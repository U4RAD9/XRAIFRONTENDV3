import React from 'react';
import { Outlet, useNavigate, Link } from 'react-router-dom';
import { useVerifiedRole, clearAuthSession } from '../../hooks/useVerifiedRole';

function AccountsLayout() {
  const navigate = useNavigate();
  const { isAuthorized, userMeta } = useVerifiedRole([
    'accounts',
    'accounts admin',
    'accounts_admin',
    'accountsadmin',
  ]);

  const fullName = userMeta?.fullName || userMeta?.userName || 'Accounts Team';
  const userType = (userMeta?.userType || 'Accounts').toString();

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#00acc1] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-slate-500">Verifying Accounts & Billing access...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#0f172a] font-sans antialiased">
      {/* Top Application Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.03)] px-4 md:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/accounts/dashboard" className="flex items-center gap-3 group">
              <img
                src="/Content/images/logo.png"
                alt="XRAi Digital"
                className="h-9 md:h-10 w-auto object-contain"
              />
              <div className="hidden sm:flex flex-col border-l border-slate-200 pl-3">
                <span className="text-[11px] uppercase font-extrabold tracking-wider text-[#233560]">
                  Accounts &amp; Billing Portal
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Encrypted Tax &amp; Invoicing Vault
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex flex-col items-end">
              <span className="text-xs font-bold text-slate-800">{fullName}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{userType}</span>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
            >
              <i className="fas fa-sign-out-alt" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 py-6">
        <Outlet />
      </main>
    </div>
  );
}

export default AccountsLayout;
