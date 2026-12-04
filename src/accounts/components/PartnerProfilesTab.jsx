import React, { useState } from 'react';
import axios from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';

function PartnerProfilesTab({
  partnerProfiles,
  serviceGroups,
  services,
  onProfilesChanged,
  initialEditProfile = null,
  onClearInitialEdit = () => {},
}) {
  const [search, setSearch] = useState('');
  const [editingProfile, setEditingProfile] = useState(initialEditProfile);
  const [formState, setFormState] = useState(() => buildFormState(initialEditProfile));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // New Option-C Fixed Rate form state
  const [rateGroup, setRateGroup] = useState('');
  const [rateService, setRateService] = useState('');
  const [rateAmount, setRateAmount] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncBanner, setSyncBanner] = useState(null);

  const handleSyncPartners = async () => {
    setSyncing(true);
    setSyncBanner(null);
    try {
      const res = await axios.post(ENDPOINTS.PARTNER_SYNC);
      setSyncBanner({ type: 'success', text: res.data?.Message || 'Partners synced successfully.' });
      onProfilesChanged();
    } catch (err) {
      setSyncBanner({
        type: 'error',
        text: err?.response?.data?.Message || `Sync failed${err?.response?.status ? ` (HTTP ${err.response.status})` : ''}.`,
      });
    } finally {
      setSyncing(false);
    }
  };

  function buildFormState(p) {
    if (!p) return {};
    return {
      company_name: p.company_name || p.partner_full_name || p.partner_username || '',
      billing_address: p.billing_address || '',
      city: p.city || '',
      state_name: p.state_name || '',
      state_code: p.state_code || '',
      pincode: p.pincode || '',
      pan_number: p.pan_number || '',
      gst_number: p.gst_number || '',
      is_gst_applicable: Boolean(p.is_gst_applicable),
      contact_person: p.contact_person || '',
      contact_phone: p.contact_phone || p.partner_mobile || '',
      billing_email: p.billing_email || '',
      payment_terms: p.payment_terms || '15 Days',
      invoice_prefix: p.invoice_prefix || 'U4RAD/X',
      is_active: p.is_active !== false,
      notes: p.notes || '',
    };
  }

  const handleToggleClientActive = async (profile) => {
    const nextState = profile.is_active === false;
    setSyncBanner(null);
    try {
      await axios.patch(`${ENDPOINTS.PARTNER_PROFILES}${profile.id}/`, {
        user: profile.user,
        is_active: nextState,
      });
      setSyncBanner({
        type: 'success',
        text: `${profile.company_name || profile.partner_username} marked ${nextState ? 'Active (visible for billing)' : 'Inactive (hidden from invoice dropdown)'}.`,
      });
      onProfilesChanged();
    } catch (err) {
      setSyncBanner({
        type: 'error',
        text: err?.response?.data?.Message || 'Failed to update client status.',
      });
    }
  };

  React.useEffect(() => {
    if (initialEditProfile) {
      openEditModal(initialEditProfile);
      onClearInitialEdit();
    }
  }, [initialEditProfile]);

  const openEditModal = (profile) => {
    setEditingProfile(profile);
    setFormState(buildFormState(profile));
    setFeedback(null);
    setRateGroup('');
    setRateService('');
    setRateAmount('');
  };

  const closeModal = () => {
    setEditingProfile(null);
    setFeedback(null);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!editingProfile) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...formState,
        user: editingProfile.user,
        pan_number: (formState.pan_number || '').trim().toUpperCase(),
        gst_number: (formState.gst_number || '').trim().toUpperCase(),
      };
      const res = await axios.patch(`${ENDPOINTS.PARTNER_PROFILES}${editingProfile.id}/`, payload);
      const updated = res.data?.profile || res.data;
      setEditingProfile(updated);
      setFeedback({ type: 'success', text: 'Partner billing profile saved & encrypted securely.' });
      onProfilesChanged();
    } catch (err) {
      const errData = err?.response?.data;
      let msg = 'Failed to save partner billing profile.';
      if (errData && typeof errData === 'object') {
        msg = Object.entries(errData)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join(' | ');
      }
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleAddRate = async (e) => {
    e.preventDefault();
    if (!editingProfile || !rateGroup || rateAmount === '') return;
    setSavingRate(true);
    setFeedback(null);
    try {
      await axios.post(ENDPOINTS.PARTNER_SERVICE_RATES, {
        partner_profile: editingProfile.id,
        service_group: Number(rateGroup),
        service: rateService ? Number(rateService) : null,
        fixed_rate: Number(rateAmount),
        is_active: true,
      });
      // Refresh latest profile details
      const res = await axios.get(`${ENDPOINTS.PARTNER_PROFILES}${editingProfile.id}/`);
      setEditingProfile(res.data);
      setRateGroup('');
      setRateService('');
      setRateAmount('');
      setFeedback({ type: 'success', text: 'Contracted service rate saved.' });
      onProfilesChanged();
    } catch (err) {
      const msg = err?.response?.data?.non_field_errors?.[0] || err?.response?.data?.Message || 'Failed to add fixed rate.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSavingRate(false);
    }
  };

  const handleDeleteRate = async (rateId) => {
    if (!window.confirm('Remove this contracted rate rule? Future unpriced bookings will revert to booking Net Amount.')) {
      return;
    }
    try {
      await axios.delete(`${ENDPOINTS.PARTNER_SERVICE_RATES}${rateId}/`);
      const res = await axios.get(`${ENDPOINTS.PARTNER_PROFILES}${editingProfile.id}/`);
      setEditingProfile(res.data);
      setFeedback({ type: 'success', text: 'Rate rule removed.' });
      onProfilesChanged();
    } catch {
      setFeedback({ type: 'error', text: 'Failed to remove rate rule.' });
    }
  };

  const filtered = (partnerProfiles || []).filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (p.company_name || '').toLowerCase().includes(q) ||
      (p.partner_username || '').toLowerCase().includes(q) ||
      (p.partner_mobile || '').toLowerCase().includes(q) ||
      (p.state_name || '').toLowerCase().includes(q)
    );
  });

  const filteredServices = (services || []).filter(
    (s) => !rateGroup || String(s.service_group) === String(rateGroup)
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#233560]">Client (Partner) Billing Directory</h2>
          <p className="text-xs text-slate-500">
            Auto-synced from Partner Users. Configure Buyer Address, PAN, GSTIN, Payment Terms &amp; Option-C fixed rates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncPartners}
            className="px-3.5 py-2 rounded-xl bg-[#00acc1] text-white text-xs font-bold hover:bg-[#008ba3] disabled:opacity-60 cursor-pointer shrink-0"
          >
            <i className={`fas fa-sync-alt mr-1.5 ${syncing ? 'fa-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Partners'}
          </button>
          <div className="relative w-full sm:w-64">
            <i className="fas fa-search text-slate-400 text-xs absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search partner, username, mobile..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00acc1]"
            />
          </div>
        </div>
      </div>

      {syncBanner && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
            syncBanner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {syncBanner.text}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 text-left">Client / Partner</th>
              <th className="px-4 py-3 text-left">Billing Address &amp; State</th>
              <th className="px-4 py-3 text-left">PAN / GST (Masked)</th>
              <th className="px-4 py-3 text-left">Payment Terms</th>
              <th className="px-4 py-3 text-center">Contract Rates</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No Partner users found matching your search.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const incomplete = !p.billing_address || !p.state_name;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{p.company_name || p.partner_full_name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            p.is_active !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-300'
                          }`}
                        >
                          {p.is_active !== false ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        @{p.partner_username} &bull; {p.partner_mobile || 'No phone'}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      {incomplete ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <i className="fas fa-exclamation-triangle text-[10px]" /> Address / State missing
                        </span>
                      ) : (
                        <>
                          <div className="text-slate-700 truncate">{p.billing_address}</div>
                          <div className="text-[11px] text-slate-500">
                            {[p.city, p.state_name, p.state_code ? `Code ${p.state_code}` : ''].filter(Boolean).join(', ')}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div>PAN: {p.masked_pan || <span className="text-slate-400">Not set</span>}</div>
                      <div>
                        GST: {p.masked_gst || <span className="text-slate-400">Not set</span>}{' '}
                        {p.is_gst_applicable && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 font-sans text-[10px] font-bold">
                            GST ON
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-700">{p.payment_terms || '15 Days'}</span>
                      <div className="text-[11px] text-slate-400">Prefix: {p.invoice_prefix || 'U4RAD/X'}</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        {(p.service_rates || []).filter((r) => r.is_active).length} rules
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleClientActive(p)}
                        className={`px-2.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer border ${
                          p.is_active !== false
                            ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {p.is_active !== false ? 'Set Inactive' : 'Set Active'}
                      </button>
                      <button
                        onClick={() => openEditModal(p)}
                        className="px-3 py-1.5 rounded-lg bg-[#233560] text-white font-semibold hover:bg-[#1a284b] transition-colors cursor-pointer"
                      >
                        Edit Details &amp; Rates
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Partner Billing Profile & Contract Rates Modal */}
      {editingProfile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h3 className="text-base font-bold text-[#233560]">
                  Edit Billing Profile: {editingProfile.company_name || editingProfile.partner_username}
                </h3>
                <p className="text-xs text-slate-500">
                  Linked Partner User: @{editingProfile.partner_username} (Encrypted PAN &amp; GST storage active)
                </p>
              </div>
              <button
                onClick={closeModal}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <i className="fas fa-times" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {feedback && (
                <div
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Company / Buyer Name *</label>
                    <input
                      required
                      value={formState.company_name}
                      onChange={(e) => setFormState({ ...formState, company_name: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#00acc1] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Payment Terms</label>
                    <input
                      value={formState.payment_terms}
                      onChange={(e) => setFormState({ ...formState, payment_terms: e.target.value })}
                      placeholder="e.g. 15 Days, 30 Days"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#00acc1] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Billing Address</label>
                  <textarea
                    rows={2}
                    value={formState.billing_address}
                    onChange={(e) => setFormState({ ...formState, billing_address: e.target.value })}
                    placeholder="Full registered billing street/building address"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#00acc1] outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                    <input
                      value={formState.city}
                      onChange={(e) => setFormState({ ...formState, city: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">State Name</label>
                    <input
                      value={formState.state_name}
                      onChange={(e) => setFormState({ ...formState, state_name: e.target.value })}
                      placeholder="e.g. Delhi, Haryana"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">State GST Code</label>
                    <input
                      value={formState.state_code}
                      onChange={(e) => setFormState({ ...formState, state_code: e.target.value })}
                      placeholder="e.g. 07, 06"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">PIN Code</label>
                    <input
                      value={formState.pincode}
                      onChange={(e) => setFormState({ ...formState, pincode: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">PAN Number (Encrypted)</label>
                    <input
                      value={formState.pan_number}
                      onChange={(e) => setFormState({ ...formState, pan_number: e.target.value.toUpperCase() })}
                      placeholder="ABCDE1234F"
                      maxLength={10}
                      className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Encrypted)</label>
                    <input
                      value={formState.gst_number}
                      onChange={(e) => setFormState({ ...formState, gst_number: e.target.value.toUpperCase() })}
                      placeholder="07ABCDE1234F1Z5"
                      maxLength={15}
                      className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Invoice Prefix</label>
                    <input
                      value={formState.invoice_prefix}
                      onChange={(e) => setFormState({ ...formState, invoice_prefix: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Contact Person</label>
                    <input
                      value={formState.contact_person}
                      onChange={(e) => setFormState({ ...formState, contact_person: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Billing Email</label>
                    <input
                      type="email"
                      value={formState.billing_email}
                      onChange={(e) => setFormState({ ...formState, billing_email: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.is_gst_applicable}
                      onChange={(e) => setFormState({ ...formState, is_gst_applicable: e.target.checked })}
                      className="w-4 h-4 accent-[#00acc1]"
                    />
                    <span className="text-xs font-bold text-slate-700">Apply GST (18% default) on invoices</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setFormState({ ...formState, is_active: !formState.is_active })}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      formState.is_active
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    <i className={`fas ${formState.is_active ? 'fa-toggle-on text-emerald-600' : 'fa-toggle-off text-rose-500'} mr-1.5`} />
                    Client Status: {formState.is_active ? 'Active (Included in Invoice Dropdown)' : 'Inactive (Hidden from Invoice Dropdown)'}
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-[#00acc1] text-white text-xs font-bold hover:bg-[#008ba3] disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Billing Profile'}
                  </button>
                </div>
              </form>

              {/* Option-C Contracted Fixed Rates */}
              <div className="border-t border-slate-200 pt-5 space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-[#233560]">
                    Option-C Contracted Fixed Service Rates (Optional)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    When generating an invoice in &ldquo;Partner Contract Rate&rdquo; mode, these fixed rates override saved patient booking net amounts.
                  </p>
                </div>

                <form onSubmit={handleAddRate} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Service Group *</label>
                    <select
                      required
                      value={rateGroup}
                      onChange={(e) => {
                        setRateGroup(e.target.value);
                        setRateService('');
                      }}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="">Select Group</option>
                      {(serviceGroups || []).map((g) => (
                        <option key={g.service_group_id} value={g.service_group_id}>
                          {g.service_group_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Specific Service (Optional)</label>
                    <select
                      value={rateService}
                      onChange={(e) => setRateService(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="">All Services in Group</option>
                      {filteredServices.map((s) => (
                        <option key={s.service_id} value={s.service_id}>
                          {s.service_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Fixed Rate (INR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={rateAmount}
                      onChange={(e) => setRateAmount(e.target.value)}
                      placeholder="e.g. 500"
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingRate}
                    className="px-4 py-2 rounded-lg bg-[#233560] text-white text-xs font-bold hover:bg-[#1a284b] disabled:opacity-60 cursor-pointer"
                  >
                    {savingRate ? 'Adding...' : '+ Add Rate'}
                  </button>
                </form>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                  {(editingProfile.service_rates || []).length === 0 ? (
                    <div className="p-3 text-center text-slate-400">
                      No custom fixed rates configured. Invoices will use saved booking Net Amount unless edited manually.
                    </div>
                  ) : (
                    (editingProfile.service_rates || []).map((r) => (
                      <div key={r.id} className="px-4 py-2.5 flex items-center justify-between bg-white">
                        <div>
                          <span className="font-bold text-slate-800">{r.service_group_name || 'Group'}</span>
                          <span className="text-slate-500">
                            {' '}
                            &rarr; {r.service_name || 'All services in group'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-emerald-700">INR {Number(r.fixed_rate || 0).toFixed(2)}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRate(r.id)}
                            className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PartnerProfilesTab;
