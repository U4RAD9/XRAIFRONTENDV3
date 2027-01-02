import React, { useState, useEffect, useCallback } from 'react';
import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';
import { openRazorpayWalletRechargeCheckout, notifyWalletUpdated } from '../utils/razorpayCheckout';

const QUICK_AMOUNTS = [100, 500, 1000, 2000];

const formatCurrency = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDateTime = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

function WalletPage() {
  const [walletBalance, setWalletBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [recharges, setRecharges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [rechargeAmount, setRechargeAmount] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('transactions');
  const [banner, setBanner] = useState(null);

  const fetchWalletData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await axiosInstance.get(ENDPOINTS.WALLET_BALANCE);
      if (res.data?.Success === true) {
        const nextBal = Number(res.data.wallet_balance || 0);
        setWalletBalance(nextBal);
        setTransactions(res.data.transactions || []);
        setRecharges(res.data.recharges || []);
        setLastSyncedAt(new Date());
        notifyWalletUpdated(nextBal);
      }
    } catch (err) {
      if (!silent) {
        setBanner({
          type: 'error',
          text: err?.response?.data?.Message || 'Unable to fetch wallet details.',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWalletData({ silent: false });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchWalletData({ silent: true });
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchWalletData({ silent: true });
      }
    }, 10000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      clearInterval(intervalId);
    };
  }, [fetchWalletData]);

  const handleAddMoney = async (e) => {
    e.preventDefault();
    const amountNum = Number(rechargeAmount);
    if (!Number.isFinite(amountNum) || amountNum < 1 || amountNum > 1000000) {
      setBanner({ type: 'error', text: 'Please enter an amount between ₹1 and ₹10,00,000.' });
      return;
    }

    setBanner(null);
    setSubmitting(true);
    try {
      await openRazorpayWalletRechargeCheckout({
        amountRupees: amountNum,
        onSuccess: (data) => {
          setBanner({
            type: 'success',
            text: `₹${amountNum.toFixed(2)} added to your wallet! Updated Balance: ${formatCurrency(data?.wallet_balance)}`,
          });
          fetchWalletData({ silent: true });
        },
        onPending: () => {
          setBanner({
            type: 'info',
            text: 'Payment received by Razorpay and is being confirmed. Balance refreshes automatically.',
          });
          fetchWalletData({ silent: true });
        },
        onDismiss: () => {
          setBanner({
            type: 'info',
            text: 'Recharge popup closed before completion.',
          });
          fetchWalletData({ silent: true });
        },
        onError: (msg) => {
          setBanner({
            type: 'error',
            text: msg || 'Wallet recharge failed.',
          });
          fetchWalletData({ silent: true });
        },
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#00acc1] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-6xl space-y-6">
      {/* Header & Live Sync */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#233560] flex items-center gap-2">
            <i className="fas fa-wallet text-[#00acc1]"></i> My Wallet
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Unified wallet balance synced in real time across Web & Mobile App.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lastSyncedAt && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live synced • {lastSyncedAt.toLocaleTimeString('en-IN')}
            </span>
          )}
          <button
            type="button"
            onClick={() => fetchWalletData({ silent: false })}
            disabled={refreshing}
            className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 text-sm font-semibold text-gray-700 shadow-xs disabled:opacity-60"
          >
            <i className={`fas fa-sync-alt ${refreshing ? 'animate-spin text-[#00acc1]' : ''}`}></i>
            Refresh
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between border ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : banner.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-cyan-50 text-cyan-800 border-cyan-200'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="ml-4 text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Balance Card + Recharge Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#233560] via-[#1c4b6e] to-[#00acc1] text-white p-6 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between opacity-90 text-sm font-medium">
              <span>Available Wallet Balance</span>
              <i className="fas fa-shield-alt text-cyan-200"></i>
            </div>
            <div className="text-4xl font-extrabold tracking-tight mt-3">
              {formatCurrency(walletBalance)}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs text-cyan-100">
            <span>Razorpay Verified Wallet</span>
            <span>Credits: {transactions.filter((t) => t.tx_type === 'CREDIT').length} | Debits: {transactions.filter((t) => t.tx_type === 'DEBIT').length}</span>
          </div>
        </div>

        <form
          onSubmit={handleAddMoney}
          className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 flex flex-col justify-between"
        >
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-1">Add Money to Wallet</h3>
            <p className="text-xs text-gray-500 mb-4">
              Pay safely via UPI, Card, Netbanking, or Wallet. Balance updates automatically after Razorpay confirmation.
            </p>

            <div className="flex flex-wrap gap-2 mb-4">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setRechargeAmount(String(amt))}
                  className={`cursor-pointer px-3.5 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
                    Number(rechargeAmount) === amt
                      ? 'bg-[#00acc1] text-white border-[#00acc1]'
                      : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-cyan-50 hover:border-[#00acc1]'
                  }`}
                >
                  + ₹{amt}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">₹</span>
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  required
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full border border-gray-300 rounded-xl pl-8 pr-4 py-2.5 text-base font-semibold text-gray-800 focus:outline-none focus:border-[#00acc1]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer bg-gradient-to-r from-[#00acc1] to-[#11A8A4] hover:from-[#0097a7] hover:to-[#0e938f] text-white font-bold px-6 py-2.5 rounded-xl shadow-sm transition-all disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? 'Opening Razorpay...' : 'Add Money'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* History Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-gray-200 bg-gray-50 px-4 pt-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className={`cursor-pointer px-4 py-2.5 text-sm font-bold rounded-t-lg border-b-2 transition-colors ${
              activeTab === 'transactions'
                ? 'border-[#00acc1] text-[#00acc1] bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Wallet Transactions ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('recharges')}
            className={`cursor-pointer px-4 py-2.5 text-sm font-bold rounded-t-lg border-b-2 transition-colors ${
              activeTab === 'recharges'
                ? 'border-[#00acc1] text-[#00acc1] bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Recharge History ({recharges.length})
          </button>
        </div>

        {activeTab === 'transactions' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white text-sm">
              <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4 text-left font-bold">Date & Time</th>
                  <th className="py-3 px-4 text-center font-bold">Type</th>
                  <th className="py-3 px-4 text-left font-bold">Reference</th>
                  <th className="py-3 px-4 text-left font-bold">Description</th>
                  <th className="py-3 px-4 text-right font-bold">Amount</th>
                  <th className="py-3 px-4 text-right font-bold">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-gray-500">
                      No wallet transactions yet. Add money to your wallet to get started.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => {
                    const isCredit = String(tx.tx_type || '').toUpperCase() === 'CREDIT';
                    return (
                      <tr key={tx.id} className="hover:bg-gray-50">
                        <td className="py-3 px-4 whitespace-nowrap">{formatDateTime(tx.created_at)}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              isCredit ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {tx.tx_type}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-medium">
                          {tx.reference_type}
                          {tx.booking_id ? ` #${tx.booking_id}` : ''}
                        </td>
                        <td className="py-3 px-4">{tx.description || '-'}</td>
                        <td
                          className={`py-3 px-4 text-right font-bold whitespace-nowrap ${
                            isCredit ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isCredit ? '+' : '-'} {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                          {formatCurrency(tx.balance_after)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full bg-white text-sm">
              <thead className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="py-3 px-4 text-left font-bold">Date & Time</th>
                  <th className="py-3 px-4 text-left font-bold">Order ID</th>
                  <th className="py-3 px-4 text-left font-bold">Payment ID</th>
                  <th className="py-3 px-4 text-right font-bold">Amount</th>
                  <th className="py-3 px-4 text-center font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {recharges.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-10 text-center text-gray-500">
                      No wallet recharges recorded yet.
                    </td>
                  </tr>
                ) : (
                  recharges.map((rec) => {
                    const st = String(rec.status || '').toUpperCase();
                    const badgeCls =
                      st === 'SUCCESS'
                        ? 'bg-emerald-100 text-emerald-700'
                        : st === 'FAILED'
                        ? 'bg-rose-100 text-rose-700'
                        : st === 'EXPIRED'
                        ? 'bg-gray-100 text-gray-600'
                        : 'bg-amber-100 text-amber-700';
                    return (
                      <tr key={rec.id} className="hover:bg-gray-50">
                        <td className="py-3 px-4 whitespace-nowrap">{formatDateTime(rec.created_at)}</td>
                        <td className="py-3 px-4 font-mono text-xs">{rec.order_id}</td>
                        <td className="py-3 px-4 font-mono text-xs">{rec.payment_id || '-'}</td>
                        <td className="py-3 px-4 text-right font-bold whitespace-nowrap">{formatCurrency(rec.amount)}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeCls}`}>
                            {st}
                          </span>
                          {rec.failure_reason && st === 'FAILED' && (
                            <p className="text-[11px] text-rose-600 mt-1 max-w-xs mx-auto">{rec.failure_reason}</p>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default WalletPage;
