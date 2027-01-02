import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';

/**
 * Live Wallet Balance header badge shared across Patient, Partner, Technician, and Admin layouts.
 * Syncs on mount, custom 'xrai-wallet-updated' events, window focus, and periodic 15s polling
 * so wallet updates from the Android app appear on the website in real time.
 */
function WalletHeaderBadge({ to = '/patient/wallet' }) {
  const [balance, setBalance] = useState(null);

  const fetchBalance = useCallback(async () => {
    const token = sessionStorage.getItem('Token');
    if (!token) return;
    try {
      const res = await axiosInstance.get(ENDPOINTS.WALLET_BALANCE);
      if (res.data?.Success === true && res.data.wallet_balance !== undefined) {
        setBalance(Number(res.data.wallet_balance));
      }
    } catch (_) {
      // Ignore silent background polling errors
    }
  }, []);

  useEffect(() => {
    fetchBalance();

    const handleWalletEvent = (e) => {
      const nextBal = e?.detail?.wallet_balance;
      if (nextBal !== undefined && nextBal !== null) {
        setBalance(Number(nextBal));
      } else {
        fetchBalance();
      }
    };

    const handleFocusOrVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchBalance();
      }
    };

    window.addEventListener('xrai-wallet-updated', handleWalletEvent);
    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchBalance();
      }
    }, 15000);

    return () => {
      window.removeEventListener('xrai-wallet-updated', handleWalletEvent);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
      clearInterval(intervalId);
    };
  }, [fetchBalance]);

  return (
    <Link
      to={to}
      title="View Wallet & Add Money"
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-50 hover:bg-cyan-100 border border-[#00acc1]/40 text-[#233560] transition-colors shadow-xs whitespace-nowrap"
    >
      <i className="fas fa-wallet text-[#00acc1] text-sm"></i>
      <span className="hidden sm:inline text-xs font-semibold text-gray-600">Wallet</span>
      <span className="text-sm font-bold text-[#00838f]">
        {balance === null ? '₹...' : `₹${balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
      </span>
    </Link>
  );
}

export default WalletHeaderBadge;
