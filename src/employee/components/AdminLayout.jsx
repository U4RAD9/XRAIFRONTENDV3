import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import { useVerifiedRole, clearAuthSession } from '../../hooks/useVerifiedRole';
import WalletHeaderBadge from '../../components/WalletHeaderBadge';

function AdminLayout() {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { isAuthorized } = useVerifiedRole(['admin']);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="w-9 h-9 border-4 border-[#00acc1] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100 font-sans">
      <AdminSidebar 
        isSidebarOpen={isSidebarOpen} 
        setIsSidebarOpen={setIsSidebarOpen} 
        handleLogout={handleLogout} 
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <header className="bg-white shadow-sm py-4 px-4 md:px-8 flex justify-between items-center z-10 sticky top-0">
          <div className="flex items-center">
            <button 
              onClick={() => setIsSidebarOpen(true)} 
              className="text-gray-800 md:hidden mr-3 focus:outline-none cursor-pointer"
            >
              <i className="fas fa-bars text-xl"></i>
            </button>
            <h1 className="text-xl md:text-2xl font-bold text-gray-800">Operations Dashboard</h1>
          </div>
          <div className="flex items-center gap-3 md:gap-4">
            <WalletHeaderBadge to="/admin/wallet" />
            <button onClick={handleLogout} className="text-gray-500 hover:text-red-500 font-semibold flex items-center transition-colors">
              <i className="fas fa-sign-out-alt mr-2"></i> Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 md:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
