import React, { useState, useEffect, useCallback } from 'react';
import axios from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import { formatInrNumber } from '../utils/generateU4radInvoicePdf';
import GenerateInvoiceTab from '../components/GenerateInvoiceTab';
import InvoicesHistoryTab from '../components/InvoicesHistoryTab';
import PartnerProfilesTab from '../components/PartnerProfilesTab';

function unwrapList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function getCurrentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function AccountsDashboard() {
  const [activeTab, setActiveTab] = useState('generate');
  const [summaryScope, setSummaryScope] = useState('current_month'); // 'current_month' | 'all_time'
  const [summary, setSummary] = useState({
    total_partners: 0,
    unbilled_completed_cases: 0,
    unbilled_estimated_amount: 0,
    total_invoices: 0,
    total_billed_amount: 0,
    total_paid_amount: 0,
    outstanding_amount: 0,
  });
  const [partnerProfiles, setPartnerProfiles] = useState([]);
  const [serviceGroups, setServiceGroups] = useState([]);
  const [services, setServices] = useState([]);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [editTargetProfile, setEditTargetProfile] = useState(null);
  const [loadError, setLoadError] = useState('');

  const loadDashboardData = useCallback(async () => {
    setLoadError('');
    const sumParams = summaryScope === 'current_month' ? { month: getCurrentMonthStr() } : {};
    const results = await Promise.allSettled([
      axios.get(ENDPOINTS.ACCOUNTS_SUMMARY, { params: sumParams }),
      axios.get(ENDPOINTS.PARTNER_PROFILES, { params: { page_size: 200 } }),
      axios.get(ENDPOINTS.SERVICE_GROUPS, { params: { page_size: 200 } }),
      axios.get(ENDPOINTS.SERVICES, { params: { page_size: 500 } }),
    ]);

    const [sumRes, profRes, sgRes, svcRes] = results;
    const errors = [];

    if (sumRes.status === 'fulfilled' && sumRes.value?.data?.summary) {
      setSummary(sumRes.value.data.summary);
    } else if (sumRes.status === 'rejected') {
      errors.push(`Summary: ${sumRes.reason?.response?.status || sumRes.reason?.message || 'failed'}`);
    }

    if (profRes.status === 'fulfilled') {
      setPartnerProfiles(unwrapList(profRes.value.data));
    } else {
      errors.push(`Partner Profiles: ${profRes.reason?.response?.status || profRes.reason?.message || 'failed'}`);
    }

    if (sgRes.status === 'fulfilled') {
      setServiceGroups(unwrapList(sgRes.value.data));
    }

    if (svcRes.status === 'fulfilled') {
      setServices(unwrapList(svcRes.value.data));
    }

    if (errors.length > 0) {
      setLoadError(`Could not load billing data (${errors.join(' | ')}). Ensure backend migrations (python manage.py migrate) and server restart are complete.`);
    }
  }, [summaryScope]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData, refreshCounter]);

  const triggerRefresh = () => {
    setRefreshCounter((c) => c + 1);
  };

  const jumpToEditProfile = (profile) => {
    setEditTargetProfile(profile);
    setActiveTab('partners');
  };

  const cards = [
    {
      label: 'Client Partners',
      value: summary.total_partners,
      sub: 'Auto-synced Partner accounts',
      icon: 'fas fa-handshake',
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Unbilled Partner Cases',
      value: summary.unbilled_completed_cases,
      sub: `Est. INR ${formatInrNumber(summary.unbilled_estimated_amount)} (Pending & Completed)`,
      icon: 'fas fa-notes-medical',
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Total Billed',
      value: `INR ${formatInrNumber(summary.total_billed_amount)}`,
      sub: `${summary.total_invoices} active invoices`,
      icon: 'fas fa-file-invoice',
      tone: 'bg-cyan-50 text-cyan-800',
    },
    {
      label: 'Outstanding Receivables',
      value: `INR ${formatInrNumber(summary.outstanding_amount)}`,
      sub: `Paid: INR ${formatInrNumber(summary.total_paid_amount)}`,
      icon: 'fas fa-rupee-sign',
      tone: 'bg-emerald-50 text-emerald-700',
    },
  ];

  const tabs = [
    { id: 'generate', label: 'Generate Invoice', icon: 'fas fa-file-circle-plus' },
    { id: 'history', label: 'Invoices History & Payments', icon: 'fas fa-receipt' },
    { id: 'partners', label: 'Client (Partner) Billing Profiles', icon: 'fas fa-building' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#233560] tracking-tight">
            Accounts &amp; Partner Billing Dashboard
          </h1>
          <p className="text-xs text-slate-500">
            Generate U4RAD monthly partner invoices from all active X-Ray / ECG &amp; diagnostic cases, manage encrypted PAN/GST details, and track payments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-bold border border-slate-200">
            <button
              type="button"
              onClick={() => setSummaryScope('current_month')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                summaryScope === 'current_month' ? 'bg-[#233560] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Current Month
            </button>
            <button
              type="button"
              onClick={() => setSummaryScope('all_time')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                summaryScope === 'all_time' ? 'bg-[#00acc1] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Time
            </button>
          </div>
          <button
            onClick={triggerRefresh}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-xs cursor-pointer"
          >
            <i className="fas fa-sync-alt mr-1.5 text-[#00acc1]" /> Refresh Data
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {loadError && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {loadError}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-start justify-between gap-3"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{card.label}</span>
              <div className="text-lg font-black text-slate-900 mt-1">{card.value}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{card.sub}</div>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}>
              <i className={`${card.icon} text-base`} />
            </div>
          </div>
        ))}
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-1.5 flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[180px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-[#233560] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <i className={tab.icon} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active View */}
      {activeTab === 'generate' && (
        <GenerateInvoiceTab
          partnerProfiles={partnerProfiles}
          onEditPartnerProfile={jumpToEditProfile}
          onInvoiceCreated={() => {
            triggerRefresh();
          }}
        />
      )}

      {activeTab === 'history' && (
        <InvoicesHistoryTab
          refreshTrigger={refreshCounter}
          onDataChanged={triggerRefresh}
        />
      )}

      {activeTab === 'partners' && (
        <PartnerProfilesTab
          partnerProfiles={partnerProfiles}
          serviceGroups={serviceGroups}
          services={services}
          onProfilesChanged={triggerRefresh}
          initialEditProfile={editTargetProfile}
          onClearInitialEdit={() => setEditTargetProfile(null)}
        />
      )}
    </div>
  );
}

export default AccountsDashboard;
