import React, { useState, useEffect, useCallback } from 'react';
import axios from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import { generateU4radInvoicePdf, formatInrNumber } from '../utils/generateU4radInvoicePdf';
import { exportBilledPatients } from '../utils/exportBilledPatients';

const STATUS_BADGES = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  ISSUED: 'bg-sky-50 text-sky-800 border-sky-200',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-800 border-amber-200',
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function InvoicesHistoryTab({ refreshTrigger, onDataChanged }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentModalInv, setPaymentModalInv] = useState(null);
  const [payForm, setPayForm] = useState({ paid_amount: '', status: 'PAID', paid_date: '', payment_reference: '', notes: '' });
  const [savingPay, setSavingPay] = useState(false);
  const [exportingId, setExportingId] = useState(null);
  const [banner, setBanner] = useState(null);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = { status: statusFilter };
      if (!showAllHistory && selectedMonth) params.month = selectedMonth;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await axios.get(ENDPOINTS.ACCOUNTS_INVOICES, { params });
      setInvoices(res.data?.results || []);
    } catch {
      setBanner({ type: 'error', text: 'Failed to load invoices.' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showAllHistory, selectedMonth, searchQuery]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices, refreshTrigger]);

  const openPaymentModal = (inv) => {
    setPaymentModalInv(inv);
    setPayForm({
      paid_amount: inv.paid_amount || inv.total_amount || '0',
      status: inv.status === 'DRAFT' ? 'ISSUED' : inv.status,
      paid_date: inv.paid_date || new Date().toISOString().slice(0, 10),
      payment_reference: inv.payment_reference || '',
      notes: inv.notes || '',
    });
  };

  const handleSavePayment = async (e) => {
    e.preventDefault();
    if (!paymentModalInv) return;
    setSavingPay(true);
    setBanner(null);
    try {
      await axios.patch(ENDPOINTS.ACCOUNTS_INVOICE_DETAIL(paymentModalInv.id), payForm);
      setPaymentModalInv(null);
      setBanner({ type: 'success', text: `Updated payment status for ${paymentModalInv.invoice_number}.` });
      loadInvoices();
      onDataChanged();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.Message || 'Failed to update payment details.',
      });
    } finally {
      setSavingPay(false);
    }
  };

  const handleCancelOrDelete = async (inv) => {
    if (inv.status === 'DRAFT' || inv.status === 'CANCELLED') {
      if (!window.confirm(`Permanently delete ${inv.status.toLowerCase()} invoice ${inv.invoice_number}? Linked bookings become unbilled again.`)) {
        return;
      }
      try {
        await axios.delete(ENDPOINTS.ACCOUNTS_INVOICE_DETAIL(inv.id));
        setBanner({ type: 'success', text: `Invoice ${inv.invoice_number} deleted.` });
        loadInvoices();
        onDataChanged();
      } catch (err) {
        setBanner({ type: 'error', text: err?.response?.data?.Message || 'Could not delete invoice.' });
      }
    } else {
      if (!window.confirm(`Mark issued invoice ${inv.invoice_number} as CANCELLED? Linked bookings will become billable again.`)) {
        return;
      }
      try {
        await axios.patch(ENDPOINTS.ACCOUNTS_INVOICE_DETAIL(inv.id), { status: 'CANCELLED' });
        setBanner({ type: 'success', text: `Invoice ${inv.invoice_number} marked Cancelled.` });
        loadInvoices();
        onDataChanged();
      } catch (err) {
        setBanner({ type: 'error', text: err?.response?.data?.Message || 'Could not cancel invoice.' });
      }
    }
  };

  const handleExportInvoiceCases = async (inv, format) => {
    setExportingId(`${inv.id}-${format}`);
    setBanner(null);
    try {
      const res = await axios.get(ENDPOINTS.ACCOUNTS_INVOICE_CASES(inv.id));
      const cases = res.data?.cases || [];
      if (cases.length === 0) {
        setBanner({ type: 'error', text: `Invoice ${inv.invoice_number} has no linked patient cases to export.` });
        return;
      }
      exportBilledPatients({
        cases,
        invoiceNumber: res.data?.invoice_number || inv.invoice_number,
        buyerName: res.data?.buyer_name || inv.buyer_name || '',
        pricingMode: 'partner_rate',
        format,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err?.response?.data?.Message || 'Could not export billed patient list.' });
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {banner && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'DRAFT', 'CANCELLED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#233560] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => {
                setShowAllHistory(false);
                if (!selectedMonth) setSelectedMonth(getCurrentMonthStr());
              }}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                !showAllHistory ? 'bg-[#00acc1] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Month Filter
            </button>
            <button
              type="button"
              onClick={() => setShowAllHistory(true)}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                showAllHistory ? 'bg-[#233560] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All History
            </button>
          </div>

          {!showAllHistory && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl font-semibold text-slate-700"
            />
          )}

          <div className="relative w-full sm:w-64">
            <i className="fas fa-search text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice no, buyer, UTR..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00acc1]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 text-left">Invoice No.</th>
              <th className="px-4 py-3 text-left">Buyer / Client</th>
              <th className="px-4 py-3 text-left">Period &amp; Date</th>
              <th className="px-4 py-3 text-center">Cases</th>
              <th className="px-4 py-3 text-right">Total (INR)</th>
              <th className="px-4 py-3 text-right">Paid (INR)</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  Loading invoices...
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  No invoices found for the selected filter.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-[#233560]">{inv.invoice_number}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{inv.buyer_name}</div>
                    <div className="text-[11px] text-slate-400">
                      {inv.masked_buyer_pan ? `PAN: ${inv.masked_buyer_pan}` : 'No PAN'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div>Dated: {inv.invoice_date}</div>
                    <div className="text-[11px] text-slate-400">
                      {inv.period_from} to {inv.period_to}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center font-semibold">{inv.total_cases}</td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    {formatInrNumber(inv.total_amount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                    {formatInrNumber(inv.paid_amount)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        STATUS_BADGES[inv.status] || STATUS_BADGES.DRAFT
                      }`}
                    >
                      {inv.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      onClick={() => generateU4radInvoicePdf(inv)}
                      className="px-2.5 py-1 rounded-lg bg-[#00acc1] text-white font-semibold hover:bg-[#008ba3] cursor-pointer"
                      title="Download official U4RAD Invoice PDF"
                    >
                      <i className="fas fa-file-pdf mr-1" /> PDF
                    </button>
                    <button
                      type="button"
                      disabled={exportingId === `${inv.id}-xlsx`}
                      onClick={() => handleExportInvoiceCases(inv, 'xlsx')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                      title="Download Billed Patient List Excel (.xlsx)"
                    >
                      <i className="fas fa-file-excel mr-1" /> {exportingId === `${inv.id}-xlsx` ? '...' : 'Excel'}
                    </button>
                    <button
                      type="button"
                      disabled={exportingId === `${inv.id}-csv`}
                      onClick={() => handleExportInvoiceCases(inv, 'csv')}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-semibold hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                      title="Download Billed Patient List CSV (.csv)"
                    >
                      <i className="fas fa-file-csv mr-1" /> {exportingId === `${inv.id}-csv` ? '...' : 'CSV'}
                    </button>
                    <button
                      onClick={() => openPaymentModal(inv)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                    >
                      Payment
                    </button>
                    {inv.status !== 'PAID' && (
                      <button
                        onClick={() => handleCancelOrDelete(inv)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        {inv.status === 'DRAFT' || inv.status === 'CANCELLED' ? 'Delete' : 'Cancel'}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Record Payment Modal */}
      {paymentModalInv && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#233560]">
                Update Payment &mdash; {paymentModalInv.invoice_number}
              </h3>
              <button
                onClick={() => setPaymentModalInv(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-3 text-xs">
              <div className="bg-slate-50 rounded-xl p-3 flex justify-between font-bold text-slate-700">
                <span>Invoice Total:</span>
                <span>INR {formatInrNumber(paymentModalInv.total_amount)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Paid Amount (INR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={payForm.paid_amount}
                    onChange={(e) => setPayForm({ ...payForm, paid_amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={payForm.status}
                    onChange={(e) => setPayForm({ ...payForm, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="ISSUED">ISSUED</option>
                    <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
                    <option value="PAID">PAID</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    value={payForm.paid_date}
                    onChange={(e) => setPayForm({ ...payForm, paid_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">UTR / Ref No.</label>
                  <input
                    value={payForm.payment_reference}
                    onChange={(e) => setPayForm({ ...payForm, payment_reference: e.target.value })}
                    placeholder="NEFT/UTR reference"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalInv(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="px-4 py-2 rounded-xl bg-[#00acc1] text-white font-bold hover:bg-[#008ba3] disabled:opacity-60 cursor-pointer"
                >
                  {savingPay ? 'Updating...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default InvoicesHistoryTab;
