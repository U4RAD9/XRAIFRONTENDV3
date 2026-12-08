import React, { useState, useEffect, useCallback } from 'react';
import axios from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import { generateU4radInvoicePdf, formatInrNumber } from '../utils/generateU4radInvoicePdf';
import { exportBilledPatients } from '../utils/exportBilledPatients';

function getMonthRangeDefaults() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${d}`,
  };
}

function buildGroupedLinesFromSelected(casesList, selectedIds, mode, periodLabel) {
  const selectedSet = new Set(selectedIds);
  const grouped = {};

  (casesList || []).forEach((c) => {
    if (c.already_billed || !selectedSet.has(c.booking_id)) return;
    const seenGroups = new Set();
    const sItems = c.service_items && c.service_items.length > 0
      ? c.service_items
      : [{ service_group_id: null, service_group_name: 'General Cases', alloc_net: c.net_amount, partner_amt: c.partner_rate_amount, has_fixed_rate: false }];

    sItems.forEach((item) => {
      const sgName = item.service_group_name || 'General Cases';
      const gKey = String(item.service_group_id || sgName);
      if (!grouped[gKey]) {
        const desc = sgName.toLowerCase().includes('case') ? sgName : `${sgName} Cases Reported`;
        grouped[gKey] = {
          service_group_id: item.service_group_id || null,
          description: desc,
          cases_count: 0,
          period_label: periodLabel || '',
          booking_net_amount: 0,
          partner_rate_amount: 0,
          has_partner_rate: false,
          booking_ids: [],
        };
      }
      if (!seenGroups.has(gKey)) {
        grouped[gKey].cases_count += 1;
        grouped[gKey].booking_ids.push(c.booking_id);
        seenGroups.add(gKey);
      }
      grouped[gKey].booking_net_amount += Number(item.alloc_net || 0);
      grouped[gKey].partner_rate_amount += Number(item.partner_amt || 0);
      if (item.has_fixed_rate) grouped[gKey].has_partner_rate = true;
    });
  });

  return Object.values(grouped).map((g) => {
    const netAmt = Number(g.booking_net_amount.toFixed(2));
    const partnerAmt = Number(g.partner_rate_amount.toFixed(2));
    const amt = mode === 'partner_fixed_rate' ? partnerAmt : netAmt;
    const rate = g.cases_count > 0 ? Number((amt / g.cases_count).toFixed(2)) : 0;
    return {
      service_group_id: g.service_group_id,
      description: g.description,
      cases_count: g.cases_count,
      period_label: g.period_label,
      unit_rate: rate,
      amount: amt,
      booking_ids: g.booking_ids,
      booking_net_amount: netAmt,
      partner_rate_amount: partnerAmt,
      has_partner_rate: g.has_partner_rate,
    };
  });
}

function statusPillClass(statusVal) {
  const s = String(statusVal || '').toLowerCase();
  if (s === 'completed' || s === 'paid') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (s === 'unpaid' || s === 'pending') {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function GenerateInvoiceTab({
  partnerProfiles,
  onEditPartnerProfile,
  onInvoiceCreated,
}) {
  const defaults = getMonthRangeDefaults();
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [dateFilterMode, setDateFilterMode] = useState('this_month'); // 'this_month' | 'custom' | 'all'
  const [fromDate, setFromDate] = useState(defaults.from);
  const [toDate, setToDate] = useState(defaults.to);
  const [pricingMode, setPricingMode] = useState('booking_net_amount');
  const [includeBilled, setIncludeBilled] = useState(false);

  const [loadingPartners, setLoadingPartners] = useState(false);
  const [billablePartners, setBillablePartners] = useState([]);
  const [availableLocations, setAvailableLocations] = useState([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [casesData, setCasesData] = useState(null);
  const [selectedBookingIds, setSelectedBookingIds] = useState([]);
  const [lineItems, setLineItems] = useState([]);

  // Invoice header metadata
  const [meta, setMeta] = useState({
    invoice_number: '',
    invoice_date: defaults.to,
    payment_terms: '15 Days',
    gst_rate: 0,
    delivery_note: '',
    supplier_ref: '',
    other_references: '',
    buyers_order_no: '',
    buyers_order_date: '',
    despatch_doc_no: '',
    delivery_note_date: '',
    despatched_through: '',
    destination: '',
    terms_of_delivery: '',
    notes: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState(null);

  const activePartnerProfiles = (partnerProfiles || []).filter((p) => p.is_active !== false);
  const selectedProfile =
    billablePartners.find((p) => String(p.id) === String(selectedPartnerId)) ||
    activePartnerProfiles.find((p) => String(p.id) === String(selectedPartnerId));

  const buildFilterParams = useCallback(() => {
    const params = {
      include_billed: includeBilled ? 'true' : 'false',
    };
    if (dateFilterMode === 'this_month') {
      params.from_date = defaults.from;
      params.to_date = defaults.to;
    } else if (dateFilterMode === 'custom' && fromDate && toDate) {
      params.from_date = fromDate;
      params.to_date = toDate;
    }
    if (selectedLocationId) {
      params.location_id = selectedLocationId;
    }
    return params;
  }, [dateFilterMode, defaults.from, defaults.to, fromDate, toDate, includeBilled, selectedLocationId]);

  const fetchBillablePartners = useCallback(async () => {
    if (dateFilterMode === 'custom') {
      if (!fromDate || !toDate) return;
      if (fromDate > toDate) {
        setBanner({ type: 'error', text: 'Period From date cannot be after Period To date.' });
        setBillablePartners([]);
        setAvailableLocations([]);
        return;
      }
    }
    setLoadingPartners(true);
    try {
      const res = await axios.get(ENDPOINTS.ACCOUNTS_BILLABLE_PARTNERS, {
        params: buildFilterParams(),
      });
      const nextPartners = res.data?.partners || [];
      const nextLocations = res.data?.locations || [];
      setBillablePartners(nextPartners);
      setAvailableLocations(nextLocations);
      if (
        selectedLocationId &&
        !nextLocations.some((l) => String(l.location_id) === String(selectedLocationId))
      ) {
        setSelectedLocationId('');
      }
      if (
        selectedPartnerId &&
        !nextPartners.some((p) => String(p.id) === String(selectedPartnerId))
      ) {
        setSelectedPartnerId('');
        setCasesData(null);
        setSelectedBookingIds([]);
        setLineItems([]);
      }
    } catch {
      setBillablePartners([]);
    } finally {
      setLoadingPartners(false);
    }
  }, [dateFilterMode, fromDate, toDate, buildFilterParams, selectedLocationId, selectedPartnerId]);

  useEffect(() => {
    fetchBillablePartners();
  }, [dateFilterMode, fromDate, toDate, selectedLocationId, includeBilled, partnerProfiles]);

  const syncLinesFromBookingSelection = useCallback((casesList, nextSelectedIds, mode, periodLabel) => {
    const autoLines = buildGroupedLinesFromSelected(casesList, nextSelectedIds, mode, periodLabel);
    setLineItems((prev) => {
      const manualLines = prev.filter((it) => !it.booking_ids || it.booking_ids.length === 0);
      return [...autoLines, ...manualLines];
    });
  }, []);

  const fetchBillableCases = useCallback(async () => {
    if (!selectedPartnerId) {
      setCasesData(null);
      setSelectedBookingIds([]);
      setLineItems([]);
      return;
    }
    if (dateFilterMode === 'custom' && (!fromDate || !toDate || fromDate > toDate)) {
      return;
    }
    setLoadingCases(true);
    setBanner(null);
    try {
      const reqParams = {
        partner_id: selectedPartnerId,
        ...buildFilterParams(),
      };
      const res = await axios.get(ENDPOINTS.ACCOUNTS_BILLABLE_CASES, {
        params: reqParams,
      });
      const data = res.data;
      const allCases = data.cases || [];
      const defaultSelected = allCases.filter((c) => !c.already_billed).map((c) => c.booking_id);
      setCasesData(data);
      setSelectedBookingIds(defaultSelected);
      setLineItems(buildGroupedLinesFromSelected(allCases, defaultSelected, pricingMode, data.period_label));
      setMeta((prev) => ({
        ...prev,
        invoice_number: data.suggested_invoice_number || prev.invoice_number,
        payment_terms: data.partner_profile?.payment_terms || prev.payment_terms || '15 Days',
        gst_rate: data.partner_profile?.is_gst_applicable ? 18 : 0,
      }));
    } catch (err) {
      const statusCode = err?.response?.status;
      const rawData = err?.response?.data;
      const detail =
        rawData?.Message ||
        rawData?.detail ||
        (typeof rawData === 'string' && rawData.length < 200 ? rawData : '') ||
        err?.message ||
        '';
      setBanner({
        type: 'error',
        text: `Failed to fetch billable cases for partner${statusCode ? ` (HTTP ${statusCode})` : ''}${detail ? `: ${detail}` : '.'}`,
      });
    } finally {
      setLoadingCases(false);
    }
  }, [selectedPartnerId, dateFilterMode, fromDate, toDate, buildFilterParams, pricingMode]);

  useEffect(() => {
    if (selectedPartnerId) {
      fetchBillableCases();
    }
  }, [selectedPartnerId, dateFilterMode, fromDate, toDate, selectedLocationId, includeBilled]);

  const toggleBookingSelection = (bookingId) => {
    const exists = selectedBookingIds.includes(bookingId);
    const nextIds = exists
      ? selectedBookingIds.filter((id) => id !== bookingId)
      : [...selectedBookingIds, bookingId];
    setSelectedBookingIds(nextIds);
    syncLinesFromBookingSelection(casesData?.cases || [], nextIds, pricingMode, casesData?.period_label || '');
  };

  const toggleSelectAllUnbilled = (selectAll) => {
    const unbilledIds = (casesData?.cases || [])
      .filter((c) => !c.already_billed)
      .map((c) => c.booking_id);
    const nextIds = selectAll ? unbilledIds : [];
    setSelectedBookingIds(nextIds);
    syncLinesFromBookingSelection(casesData?.cases || [], nextIds, pricingMode, casesData?.period_label || '');
  };

  const handlePricingModeChange = (nextMode) => {
    setPricingMode(nextMode);
    setLineItems((prev) =>
      prev.map((item) => {
        if (!item.booking_ids || item.booking_ids.length === 0) return item;
        const amt = nextMode === 'partner_fixed_rate' ? item.partner_rate_amount : item.booking_net_amount;
        const rate = item.cases_count > 0 ? Number((amt / item.cases_count).toFixed(2)) : 0;
        return { ...item, amount: amt, unit_rate: rate };
      })
    );
  };

  const updateLineItem = (idx, field, value) => {
    setLineItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, [field]: value };
        if (field === 'amount' && Number(updated.cases_count) > 0) {
          updated.unit_rate = Number((Number(value || 0) / Number(updated.cases_count)).toFixed(2));
        }
        return updated;
      })
    );
  };

  const addCustomLine = () => {
    const periodLabel = casesData?.period_label || `${fromDate} to ${toDate}`;
    setLineItems((prev) => [
      ...prev,
      {
        service_group_id: null,
        description: 'Other Diagnostic Service Charges',
        cases_count: 1,
        period_label: periodLabel,
        unit_rate: 0,
        amount: 0,
        booking_ids: [],
      },
    ]);
  };

  const removeLine = (idx) => {
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const taxableTotal = lineItems.reduce((sum, it) => sum + Number(it.amount || 0), 0);
  const gstPct = Number(meta.gst_rate || 0);
  const taxAmount = Number(((taxableTotal * gstPct) / 100).toFixed(2));
  const grandTotal = Number((taxableTotal + taxAmount).toFixed(2));
  const totalCasesCount = lineItems.reduce((sum, it) => sum + Number(it.cases_count || 0), 0);

  const allCases = casesData?.cases || [];
  const unbilledCount = allCases.filter((c) => !c.already_billed).length;
  const allUnbilledSelected = unbilledCount > 0 && selectedBookingIds.length === unbilledCount;
  const selectedCasesForExport = allCases.filter((c) => selectedBookingIds.includes(c.booking_id));

  const handleExportSelected = (format) => {
    const exported = exportBilledPatients({
      cases: selectedCasesForExport,
      invoiceNumber: meta.invoice_number,
      buyerName: selectedProfile?.company_name || casesData?.partner?.name || '',
      pricingMode,
      format,
    });
    if (!exported) {
      setBanner({ type: 'error', text: 'Select at least one patient case to download the patient list.' });
    }
  };

  const handleGenerate = async (saveStatus) => {
    if (!selectedPartnerId) {
      setBanner({ type: 'error', text: 'Please select a Client (Partner) first.' });
      return;
    }
    if (lineItems.length === 0) {
      setBanner({ type: 'error', text: 'Select at least one patient case or add a custom service line before generating.' });
      return;
    }
    setSubmitting(true);
    setBanner(null);
    try {
      const selectedDates = allCases
        .filter((c) => selectedBookingIds.includes(c.booking_id) && c.date)
        .map((c) => c.date)
        .sort();
      const effectiveFrom =
        dateFilterMode === 'this_month'
          ? defaults.from
          : dateFilterMode === 'custom'
            ? fromDate
            : selectedDates[0] || casesData?.suggested_period_from || meta.invoice_date;
      const effectiveTo =
        dateFilterMode === 'this_month'
          ? defaults.to
          : dateFilterMode === 'custom'
            ? toDate
            : selectedDates[selectedDates.length - 1] || casesData?.suggested_period_to || meta.invoice_date;

      const payload = {
        partner_id: Number(selectedPartnerId),
        period_from: effectiveFrom,
        period_to: effectiveTo,
        invoice_date: meta.invoice_date,
        invoice_number: meta.invoice_number.trim() || undefined,
        payment_terms: meta.payment_terms,
        gst_rate: gstPct,
        pricing_mode: pricingMode,
        status: saveStatus,
        delivery_note: meta.delivery_note,
        supplier_ref: meta.supplier_ref,
        other_references: meta.other_references,
        buyers_order_no: meta.buyers_order_no,
        buyers_order_date: meta.buyers_order_date || null,
        despatch_doc_no: meta.despatch_doc_no,
        delivery_note_date: meta.delivery_note_date || null,
        despatched_through: meta.despatched_through,
        destination: meta.destination,
        terms_of_delivery: meta.terms_of_delivery,
        notes: meta.notes,
        items: lineItems.map((it) => ({
          service_group_id: it.service_group_id || null,
          description: it.description,
          cases_count: Number(it.cases_count || 0),
          period_label: it.period_label,
          unit_rate: Number(it.unit_rate || 0),
          amount: Number(it.amount || 0),
          booking_ids: it.booking_ids || [],
        })),
      };

      const res = await axios.post(ENDPOINTS.ACCOUNTS_INVOICES, payload);
      const createdInv = res.data?.invoice;
      if (createdInv && saveStatus === 'ISSUED') {
        generateU4radInvoicePdf(createdInv);
      }
      setBanner({
        type: 'success',
        text: `Invoice ${createdInv?.invoice_number} saved${saveStatus === 'ISSUED' ? ' & PDF downloaded' : ' as Draft'}!`,
      });
      onInvoiceCreated();
      fetchBillablePartners();
      fetchBillableCases();
    } catch (err) {
      setBanner({
        type: 'error',
        text: `Failed to generate invoice${err?.response?.status ? ` (HTTP ${err.response.status})` : ''}: ${err?.response?.data?.Message || err?.message || 'Unknown error'}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {banner && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Step 1: Select Billing Period, Location & Partner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#233560]">1. Select Billing Period, Location &amp; Client (Partner)</h2>
            <p className="text-[11px] text-slate-500">
              Only active partners with cases in the selected period and location appear in the dropdown below.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeBilled}
              onChange={(e) => setIncludeBilled(e.target.checked)}
              className="accent-[#00acc1]"
            />
            Show already-billed cases in reference list
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Billing Period Scope</label>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setDateFilterMode('this_month')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dateFilterMode === 'this_month'
                      ? 'bg-[#233560] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Current Month
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilterMode('custom')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dateFilterMode === 'custom'
                      ? 'bg-[#00acc1] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Custom Period
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilterMode('all')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    dateFilterMode === 'all'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Dates
                </button>
              </div>
            </div>

            {dateFilterMode === 'custom' && (
              <>
                <div className="flex-1 min-w-[125px]">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Period From *</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="flex-1 min-w-[125px]">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Period To *</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                </div>
              </>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Location Filter ({availableLocations.length})
            </label>
            <select
              value={selectedLocationId}
              onChange={(e) => setSelectedLocationId(e.target.value)}
              className="w-full px-3 py-2.5 text-xs border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-[#00acc1] outline-none font-semibold"
            >
              <option value="">All Locations</option>
              {availableLocations.map((loc) => (
                <option key={loc.location_id} value={loc.location_id}>
                  {loc.location_name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Active Client / Partner ({loadingPartners ? '...' : billablePartners.length}) *
            </label>
            <select
              value={selectedPartnerId}
              onChange={(e) => setSelectedPartnerId(e.target.value)}
              disabled={loadingPartners}
              className="w-full px-3 py-2.5 text-xs border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-[#00acc1] outline-none font-semibold disabled:opacity-60"
            >
              <option value="">
                {loadingPartners
                  ? 'Loading partners with cases...'
                  : billablePartners.length === 0
                    ? '-- No partners have cases in selected period/location --'
                    : '-- Select Partner With Cases --'}
              </option>
              {billablePartners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.company_name || p.partner_full_name} (@{p.partner_username}) — {p.cases_count} {p.cases_count === 1 ? 'case' : 'cases'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Partner Billing Snapshot Card */}
        {selectedProfile && (
          <div
            className={`rounded-xl border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
              !selectedProfile.billing_address || !selectedProfile.state_name
                ? 'bg-amber-50 border-amber-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="text-xs space-y-0.5">
              <div className="font-bold text-[#233560] flex items-center gap-2">
                {selectedProfile.company_name}
                {(!selectedProfile.billing_address || !selectedProfile.state_name) && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                    Billing Address / State Missing
                  </span>
                )}
              </div>
              <div className="text-slate-600">
                {selectedProfile.billing_address || 'No billing address saved yet'}
                {selectedProfile.state_name ? ` — ${selectedProfile.state_name} (${selectedProfile.state_code || '-'})` : ''}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                PAN: {selectedProfile.masked_pan || 'Not set'} &bull; GST: {selectedProfile.masked_gst || 'Not set'} &bull; Terms: {selectedProfile.payment_terms || '15 Days'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onEditPartnerProfile(selectedProfile)}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#233560] hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <i className="fas fa-edit mr-1.5" /> Edit Partner Details &amp; Rates
            </button>
          </div>
        )}
      </div>

      {/* Step 2: Patient Cases Preview & Selection BEFORE Billing */}
      {selectedPartnerId && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#233560]">
                2. Patients &amp; Cases Ready to Be Billed{' '}
                {loadingCases ? '(Loading...)' : `(${selectedBookingIds.length} of ${unbilledCount} selected)`}
              </h2>
              <p className="text-[11px] text-slate-500">
                Verify the patient list below before proceeding. Uncheck any patient case if you want to exclude it from this invoice.
              </p>
            </div>
            {unbilledCount > 0 && (
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => toggleSelectAllUnbilled(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-[#233560] font-bold hover:bg-slate-200 cursor-pointer"
                >
                  Select All ({unbilledCount})
                </button>
                <button
                  type="button"
                  onClick={() => toggleSelectAllUnbilled(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Clear Selection
                </button>
                <button
                  type="button"
                  disabled={selectedCasesForExport.length === 0}
                  onClick={() => handleExportSelected('xlsx')}
                  title="Download selected patients as Excel (.xlsx)"
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                >
                  <i className="fas fa-file-excel mr-1" /> Excel
                </button>
                <button
                  type="button"
                  disabled={selectedCasesForExport.length === 0}
                  onClick={() => handleExportSelected('csv')}
                  title="Download selected patients as CSV (.csv)"
                  className="px-3 py-1.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold hover:bg-sky-100 disabled:opacity-40 cursor-pointer"
                >
                  <i className="fas fa-file-csv mr-1" /> CSV
                </button>
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-72 overflow-y-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2.5 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allUnbilledSelected}
                      onChange={(e) => toggleSelectAllUnbilled(e.target.checked)}
                      className="accent-[#00acc1] cursor-pointer"
                      disabled={unbilledCount === 0}
                    />
                  </th>
                  <th className="px-3 py-2.5 text-left">ID</th>
                  <th className="px-3 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-left">Patient Name</th>
                  <th className="px-3 py-2.5 text-left">Location</th>
                  <th className="px-3 py-2.5 text-left">Services</th>
                  <th className="px-3 py-2.5 text-center">Case Status</th>
                  <th className="px-3 py-2.5 text-center">Payment Status</th>
                  <th className="px-3 py-2.5 text-right">Booking Net</th>
                  <th className="px-3 py-2.5 text-right">Partner Rate</th>
                  <th className="px-3 py-2.5 text-center">Billing State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allCases.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                      No billable patient cases found for this partner in the selected period / location.
                    </td>
                  </tr>
                ) : (
                  allCases.map((c) => {
                    const checked = !c.already_billed && selectedBookingIds.includes(c.booking_id);
                    return (
                      <tr
                        key={c.booking_id}
                        className={checked ? 'bg-cyan-50/30 hover:bg-cyan-50/60' : 'hover:bg-slate-50'}
                      >
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            disabled={c.already_billed}
                            checked={checked}
                            onChange={() => toggleBookingSelection(c.booking_id)}
                            className="accent-[#00acc1] cursor-pointer disabled:opacity-40"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">#{c.booking_id}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{c.date}</td>
                        <td className="px-3 py-2 font-bold text-slate-800">{c.patient_name}</td>
                        <td className="px-3 py-2 text-slate-600">{c.location || 'N/A'}</td>
                        <td className="px-3 py-2 text-slate-600">{c.services}</td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusPillClass(
                              c.booking_status
                            )}`}
                          >
                            {c.booking_status || 'Pending'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusPillClass(
                              c.payment_status
                            )}`}
                          >
                            {c.payment_status || 'Pending'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatInrNumber(c.net_amount)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-cyan-800">
                          {formatInrNumber(c.partner_rate_amount)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {c.already_billed ? (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold text-[10px]">
                              Billed ({c.billed_invoice_number})
                            </span>
                          ) : checked ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                              Included
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-semibold text-[10px]">
                              Unchecked
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Step 3: Grouped Service Line Items & Invoice Metadata */}
      {selectedPartnerId && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#233560]">
                3. Invoice Service Line Items (Grouped from Selected Patients)
              </h2>
              <p className="text-[11px] text-slate-500">
                Uses patient Booking Net Amount by default; switch to Partner Fixed Rate or edit any line amount directly.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => handlePricingModeChange('booking_net_amount')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    pricingMode === 'booking_net_amount'
                      ? 'bg-[#233560] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Booking Net Amount
                </button>
                <button
                  type="button"
                  onClick={() => handlePricingModeChange('partner_fixed_rate')}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    pricingMode === 'partner_fixed_rate'
                      ? 'bg-[#00acc1] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Partner Fixed Rate (Option C)
                </button>
              </div>
              <button
                type="button"
                onClick={addCustomLine}
                className="px-3 py-2 rounded-xl bg-slate-100 text-[#233560] text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                + Add Custom Line
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2.5 text-center w-12">Sl</th>
                  <th className="px-3 py-2.5 text-left">Description of Services</th>
                  <th className="px-3 py-2.5 text-left w-44">Period Label</th>
                  <th className="px-3 py-2.5 text-center w-24">Cases No.</th>
                  <th className="px-3 py-2.5 text-right w-36">Amount (INR)</th>
                  <th className="px-3 py-2.5 text-center w-14"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lineItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Select patient cases above or add a custom service line to populate the invoice.
                    </td>
                  </tr>
                ) : (
                  lineItems.map((it, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 text-center font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <input
                          value={it.description}
                          onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        />
                        {it.has_partner_rate && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-cyan-700">
                            Contract fixed rate rule matched
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          value={it.period_label}
                          onChange={(e) => updateLineItem(idx, 'period_label', e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-slate-600"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          value={it.cases_count}
                          onChange={(e) => updateLineItem(idx, 'cases_count', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-center font-bold"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={it.amount}
                          onChange={(e) => updateLineItem(idx, 'amount', e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-right font-bold text-[#233560]"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                          title="Remove row"
                        >
                          <i className="fas fa-trash-alt" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Step 4: U4RAD Invoice Header Metadata & Totals */}
          <div className="border-t border-slate-200 pt-4 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              4. Invoice Header, Tax &amp; Dispatch Details
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Invoice No.</label>
                <input
                  value={meta.invoice_number}
                  onChange={(e) => setMeta({ ...meta, invoice_number: e.target.value })}
                  placeholder="Auto e.g. U4RAD/X/1/26-27"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-[#233560]"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Dated *</label>
                <input
                  type="date"
                  value={meta.invoice_date}
                  onChange={(e) => setMeta({ ...meta, invoice_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mode / Terms of Payment</label>
                <input
                  value={meta.payment_terms}
                  onChange={(e) => setMeta({ ...meta, payment_terms: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">GST Rate (%)</label>
                <select
                  value={meta.gst_rate}
                  onChange={(e) => setMeta({ ...meta, gst_rate: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold"
                >
                  <option value={0}>0% (Exempt / NIL)</option>
                  <option value={5}>5% GST</option>
                  <option value={12}>12% GST</option>
                  <option value={18}>18% GST</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Delivery Note</label>
                <input
                  value={meta.delivery_note}
                  onChange={(e) => setMeta({ ...meta, delivery_note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Supplier&apos;s Ref.</label>
                <input
                  value={meta.supplier_ref}
                  onChange={(e) => setMeta({ ...meta, supplier_ref: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Buyer&apos;s Order No.</label>
                <input
                  value={meta.buyers_order_no}
                  onChange={(e) => setMeta({ ...meta, buyers_order_no: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination / Remarks</label>
                <input
                  value={meta.destination}
                  onChange={(e) => setMeta({ ...meta, destination: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            {/* Grand Total & Action Footer */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-6 text-xs">
                <div>
                  <span className="text-slate-500 block">Total Cases</span>
                  <span className="text-base font-black text-slate-900">{totalCasesCount}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Taxable Value</span>
                  <span className="text-base font-black text-slate-900">INR {formatInrNumber(taxableTotal)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tax ({gstPct}%)</span>
                  <span className="text-base font-bold text-slate-700">INR {formatInrNumber(taxAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Grand Total</span>
                  <span className="text-lg font-black text-[#00acc1]">INR {formatInrNumber(grandTotal)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={selectedCasesForExport.length === 0}
                  onClick={() => handleExportSelected('xlsx')}
                  title="Download selected patients Excel (.xlsx)"
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                >
                  <i className="fas fa-file-excel mr-1.5" />
                  Download Excel
                </button>
                <button
                  type="button"
                  disabled={selectedCasesForExport.length === 0}
                  onClick={() => handleExportSelected('csv')}
                  title="Download selected patients CSV (.csv)"
                  className="px-3.5 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                >
                  <i className="fas fa-file-csv mr-1.5" />
                  Download CSV
                </button>
                <button
                  type="button"
                  disabled={submitting || lineItems.length === 0}
                  onClick={() => handleGenerate('DRAFT')}
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={submitting || lineItems.length === 0}
                  onClick={() => handleGenerate('ISSUED')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#233560] to-[#00acc1] text-white text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  <i className="fas fa-file-pdf mr-1.5" />
                  {submitting ? 'Generating...' : 'Generate Invoice & Download PDF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GenerateInvoiceTab;
