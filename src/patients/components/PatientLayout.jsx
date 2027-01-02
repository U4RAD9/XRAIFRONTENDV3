import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import PatientSidebar from './PatientSidebar';
import { useVerifiedRole, clearAuthSession } from '../../hooks/useVerifiedRole';
import WalletHeaderBadge from '../../components/WalletHeaderBadge';

function PatientLayout() {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { isAuthorized, userMeta } = useVerifiedRole(['patient']);
  const userName = userMeta.fullName || userMeta.userName || 'Patient';

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="w-9 h-9 border-4 border-[#11A8A4] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100 font-sans">
      <PatientSidebar 
        isSidebarOpen={isSidebarOpen} 
        setIsSidebarOpen={setIsSidebarOpen} 
        handleLogout={handleLogout} 
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <header className="bg-white shadow-sm py-4 px-6 md:px-8 flex justify-between items-center z-50 sticky top-0">
          {/* Desktop Header */}
          <div className="hidden md:flex justify-between items-center w-full">
            <h1 className="text-xl font-bold text-gray-800">Welcome {userName}</h1>
            <div className="flex items-center gap-4">
              <WalletHeaderBadge to="/patient/wallet" />
              <button onClick={handleLogout} className="text-gray-500 hover:text-red-500 font-semibold flex items-center transition-colors">
                <i className="fas fa-sign-out-alt mr-2"></i> Logout
              </button>
            </div>
          </div>
          
          {/* Mobile Header */}
          <div className="flex md:hidden justify-between items-center w-full gap-2">
            <div className="text-gray-800 leading-tight">
              Welcome <br />
              <span className="text-[#11A8A4] font-bold">{userName}</span>
            </div>
            <div className="flex items-center gap-3">
              <WalletHeaderBadge to="/patient/wallet" />
              <button onClick={() => setIsSidebarOpen(true)} className="text-gray-800 focus:outline-none">
                 <i className="fas fa-bars text-2xl"></i>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 2xl:p-8 xl:p-8 lg:p-8 md:p-8 p-2 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default PatientLayout;

