import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

function Layout() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Only auto-redirect to dashboard when visiting the root home page ('/') with an active session.
    // Do NOT redirect when user is explicitly visiting public sub-pages like /technician-onboarding, /join-as-technician, /about, /services, etc.
    if (location.pathname !== '/') {
      return;
    }

    const token = sessionStorage.getItem('Token');
    if (!token) {
      return;
    }

    const role = (sessionStorage.getItem('UserType') || '').toLowerCase();
    if (role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
    } else if (role === 'patient') {
      navigate('/patient/dashboard', { replace: true });
    } else if (role === 'technician admin' || role === 'technicianadmin' || role === 'technician_admin') {
      navigate('/technician-admin/dashboard', { replace: true });
    } else if (role === 'accounts' || role === 'accounts admin' || role === 'accountsadmin' || role === 'accounts_admin') {
      navigate('/accounts/dashboard', { replace: true });
    }
  }, [navigate, location.pathname]);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="flex-grow container mx-auto px-2 md:px-4 py-2 md:py-3">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default Layout;
