import { Outlet, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

function Layout() {
  const navigate = useNavigate();

  useEffect(() => {
    const role = (sessionStorage.getItem('UserType') || '').toLowerCase();
    if (role === 'admin') {
      navigate('/admin/dashboard', { replace: true });
    } else if (role === 'patient') {
      navigate('/patient/dashboard', { replace: true });
    } else if (role === 'technician admin' || role === 'technicianadmin' || role === 'technician_admin') {
      navigate('/technician-admin/dashboard', { replace: true });
    }
  }, [navigate]);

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
