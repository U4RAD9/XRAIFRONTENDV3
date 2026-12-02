import React from 'react';
import { Outlet } from 'react-router-dom';
import { useVerifiedRole, clearAuthSession } from '../../hooks/useVerifiedRole';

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
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-bold text-[#233560]">
              Welcome {userMeta.fullName || userMeta.userName}
            </h1>
            <button
              onClick={() => {
                try {
                  window.Capacitor?.Plugins?.NativeTracking?.stopTracking?.();
                } catch (e) {}
                clearAuthSession();
                localStorage.removeItem('activeTrackingBookingId');
                window.location.href = '/login';
              }}
              className="text-gray-600 hover:text-gray-900 font-medium flex items-center gap-2 cursor-pointer"
            >
              <i className="fas fa-sign-out-alt"></i> Logout
            </button>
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
