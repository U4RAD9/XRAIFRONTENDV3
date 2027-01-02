import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { useVerifiedRole, clearAuthSession } from '../../hooks/useVerifiedRole';
import WalletHeaderBadge from '../../components/WalletHeaderBadge';

function TechnicianLayout() {
  const { isAuthorized, userMeta } = useVerifiedRole(['technician'], { restoreNativeTechnician: true });

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-9 h-9 border-4 border-[#00acc1] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-30">
        <div className="px-4 sm:px-8">
          <div className="flex justify-between items-center h-16 gap-3">
            <div className="flex items-center gap-4">
              <Link to="/technician/dashboard" className="text-lg sm:text-xl font-bold text-[#233560] hover:text-[#00acc1] transition-colors">
                Welcome {userMeta.fullName || userMeta.userName}
              </Link>
              <Link to="/technician/dashboard" className="hidden sm:inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-[#00acc1]">
                <i className="fas fa-home"></i> Dashboard
              </Link>
            </div>
            <div className="flex items-center gap-3 sm:gap-4">
              <WalletHeaderBadge to="/technician/wallet" />
              <button
                onClick={() => {
                  try {
                    window.Capacitor?.Plugins?.NativeTracking?.stopTracking?.();
                  } catch (e) {}
                  clearAuthSession();
                  localStorage.removeItem('activeTrackingBookingId');
                  window.location.href = '/login';
                }}
                className="text-gray-600 hover:text-gray-900 font-medium flex items-center gap-2 cursor-pointer text-sm sm:text-base"
              >
                <i className="fas fa-sign-out-alt"></i> <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>
      <main className="flex-1 py-4 px-4 sm:py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

export default TechnicianLayout;
