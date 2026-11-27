import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, NavLink, Link } from 'react-router-dom';

function TechnicianAdminLayout() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [userType, setUserType] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem('Token');
    const role = (sessionStorage.getItem('UserType') || '').toLowerCase();

    // Enforce role isolation: Allow Technician Admin (and SuperAdmin/Admin if managing)
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }

    const isTechAdmin = role === 'technician admin' || role === 'technicianadmin' || role === 'technician_admin';
    const isMasterAdmin = role === 'admin' || role === 'superadmin';

    if (!isTechAdmin && !isMasterAdmin) {
      navigate('/login', { replace: true });
      return;
    }

    setFullName(sessionStorage.getItem('FullName') || sessionStorage.getItem('UserName') || 'Technician Admin');
    setUserType(sessionStorage.getItem('UserType') || 'Technician Admin');
    setIsAuthorized(true);
  }, [navigate]);

  const handleLogout = () => {
    sessionStorage.clear();
    localStorage.removeItem('Token');
    localStorage.removeItem('UserType');
    navigate('/login', { replace: true });
  };

  const navItems = [
    {
      to: '/technician-admin/dashboard',
      label: 'Onboarding Applications',
      icon: 'fas fa-user-doctor',
      description: 'Review applicants, manage agreed rates & dispatch approval emails'
    }
  ];

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-bold text-slate-500">Verifying Technician Admin access...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-[#0f172a] font-sans antialiased">
      {/* Top Application Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_1px_3px_rgba(0,0,0,0.03)] px-4 md:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Brand & Portal Badge */}
          <div className="flex items-center gap-3">
            <Link to="/technician-admin/dashboard" className="flex items-center gap-2 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#00acc1] to-[#008ba3] flex items-center justify-center text-white shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform">
                <i className="fas fa-user-md text-lg"></i>
              </div>
              <div className="flex flex-col">
                <span className="font-black text-lg tracking-tight text-slate-900 group-hover:text-cyan-700 transition-colors flex items-center gap-1.5">
                  XRAi <span className="text-[#00acc1]">Digital</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-800">
                  Technician Admin Portal
                </span>
              </div>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-800 border border-cyan-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00acc1] animate-pulse"></span>
              Field Operations
            </span>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`
                }
              >
                <i className={`${item.icon} text-xs`}></i>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* User Profile & Logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-slate-800 truncate max-w-[150px]">
                {fullName}
              </span>
              <span className="text-[10px] text-cyan-700 font-semibold tracking-wide">
                {userType}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Sign out of Technician Admin"
            >
              <i className="fas fa-sign-out-alt text-xs"></i>
              <span className="hidden sm:inline">Logout</span>
            </button>

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 focus:outline-none"
            >
              <i className={`fas ${mobileMenuOpen ? 'fa-times' : 'fa-bars'} text-lg`}></i>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-3 pt-3 border-t border-slate-100 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                <i className={`${item.icon} mr-2`}></i>
                {item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200/70 py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>&copy; {new Date().getFullYear()} XRAi Digital. Technician Field Operations Management.</span>
          <span className="text-[11px] text-slate-400">Restricted Technician Admin Console</span>
        </div>
      </footer>
    </div>
  );
}

export default TechnicianAdminLayout;
