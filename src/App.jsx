import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import axios from 'axios';
import Layout from './components/Layout';
import ScrollToTop from './components/ScrollToTop';
import SessionTimeoutHandler from './components/SessionTimeoutHandler';
import AdminLayout from './employee/components/AdminLayout';
import Home from './pages/Home';
import Login from './pages/Login';
import Registration from './pages/Registration';
import AdminDashboard from './employee/pages/AdminDashboard';
import PatientDashboard from './patients/pages/PatientDashboard';
import PatientLayout from './patients/components/PatientLayout';
import Pricing from './pages/Pricing';
import Corporate from './pages/Corporate';
import SlotBooking from './patients/pages/SlotBooking';
import PatientPrivacyConsent from './patients/pages/PatientPrivacyConsent';
import PartnerLayout from './partner/components/PartnerLayout';
import PartnerDashboard from './partner/pages/PartnerDashboard';
import PartnerBooking from './partner/pages/PartnerBooking';
import PartnerMakeBooking from './partner/pages/PartnerMakeBooking';
import PartnerEditBooking from './partner/pages/PartnerEditBooking';
import TechnicianLayout from './technician/components/TechnicianLayout';
import TechnicianDashboard from './technician/pages/TechnicianDashboard';
import TechnicianEditBooking from './technician/pages/TechnicianEditBooking';
import About from './pages/About';
import ContactUs from './pages/ContactUs';
import Services from './pages/Services';
// import PublicHealthService from './pages/PublicHealthService';
// import RuralPoct from './pages/RuralPoct';
import Partners from './pages/Partners';
import MediaAndGallery from './pages/MediaAndGallery';
import TermsAndConditions from './pages/TermsAndConditions';
import PrivacyPolicy from './pages/PrivacyPolicy';
import DpdpNotice from './pages/DpdpNotice';
import TechnicianOnboarding from './pages/TechnicianOnboarding';
import AdminLocations from './employee/pages/AdminLocations';
import AdminServiceGroups from './employee/pages/AdminServiceGroups';
import AdminServices from './employee/pages/AdminServices';
import AdminPriceRateMaster from './employee/pages/AdminPriceRateMaster';
import AdminOffersMaster from './employee/pages/AdminOffersMaster';
import AdminSlotMaster from './employee/pages/AdminSlotMaster';
import AdminBookings from './employee/pages/AdminBookings';
import AdminTechnicianSummaryReport from './employee/pages/AdminTechnicianSummaryReport';
import TechnicianAdminLayout from './technicianAdmin/components/TechnicianAdminLayout';
import TechnicianAdminDashboard from './technicianAdmin/pages/TechnicianAdminDashboard';
import AdminEditBooking from './employee/pages/AdminEditBooking';
import AdminMakeBooking from './employee/pages/AdminMakeBooking';
import AdminBookingReport from './employee/pages/AdminBookingReport';
import AdminRegistrationTypes from './employee/pages/AdminRegistrationTypes';
import AdminServiceProviders from './employee/pages/AdminServiceProviders';
import AdminManageUsers from './employee/pages/AdminManageUsers';
import AdminPatients from './employee/pages/AdminPatients';
import AdminContactInquiries from './employee/pages/AdminContactInquiries';
import ChannelPartnerLayout from './channelPartner/components/ChannelPartnerLayout';
import ChannelPartnerDashboard from './channelPartner/pages/ChannelPartnerDashboard';
import ChannelPartnerPackages from './channelPartner/pages/ChannelPartnerPackages';
import ChannelPartnerRegistration from './channelPartner/pages/ChannelPartnerRegistration';
import ChannelPartnerFamilyList from './channelPartner/pages/ChannelPartnerFamilyList';
import SuperAdminLayout from './superadmin/components/SuperAdminLayout';
import SuperAdminConsentManagement from './superadmin/pages/SuperAdminConsentManagement';
import ConsultantLayout from './consultant/components/ConsultantLayout';
import ConsultantExamPortal from './consultant/pages/ConsultantExamPortal';
import ConsultantAdminLayout from './consultantAdmin/components/ConsultantAdminLayout';
import ConsultantAdminEvaluations from './consultantAdmin/pages/ConsultantAdminEvaluations';
import ConsultantAdminManageDoctors from './consultantAdmin/pages/ConsultantAdminManageDoctors';
import ChannelPartnerAiVital from './channelPartner/pages/ChannelPartnerAiVital';
import AccountsLayout from './accounts/components/AccountsLayout';
import AccountsDashboard from './accounts/pages/AccountsDashboard';
import WalletPage from './components/WalletPage';

// Set up global Axios interceptor for Authentication
axios.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('Token');
  if (token) {
    // Preserve explicit Token auth for cbackend/rural-health APIs
    const hasAuth = config.headers.Authorization || config.headers.authorization;
    if (hasAuth && (String(hasAuth).startsWith('Token ') || String(hasAuth).startsWith('Bearer '))) {
      return config;
    }
    // For rural-health/campmanager domains use Token, otherwise Bearer
    const isRural = config.url && (config.url.includes('cbackend.xraidigital.com') || config.url.includes('rural-health') || config.url.includes('/api/campmanager'));
    config.headers.Authorization = isRural ? `Token ${token}` : `Bearer ${token}`;
  }
  return config;
});

function App() {
  return (
    <HelmetProvider>
      <Router>
        <ScrollToTop />
        <SessionTimeoutHandler />
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="pricing" element={<Pricing />} />
            <Route path="corporate" element={<Corporate />} />
            <Route path="about" element={<About />} />
            <Route path="contact-us" element={<ContactUs />} />
            <Route path="services" element={<Services />} />
            {/* <Route path="services/at-home-retail" element={<Services />} /> */}
            {/* <Route path="services/public-health-service" element={<PublicHealthService />} /> */}
            {/* <Route path="services/rural-poct" element={<RuralPoct />} /> */}
            <Route path="partners" element={<Partners />} />
            <Route path="media-and-gallery" element={<MediaAndGallery />} />
            <Route path="terms-and-conditions" element={<TermsAndConditions />} />
            <Route path="privacy-policy" element={<PrivacyPolicy />} />
            <Route path="dpdpnotice" element={<DpdpNotice />} />
            <Route path="dpdp-notice" element={<DpdpNotice />} />
            <Route path="technician-onboarding" element={<TechnicianOnboarding />} />
            <Route path="join-as-technician" element={<TechnicianOnboarding />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Registration />} />
          </Route>

          <Route path="/patient" element={<PatientLayout />}>
            <Route path="dashboard" element={<PatientDashboard />} />
            <Route path="book-slot" element={<SlotBooking />} />
            <Route path="wallet" element={<WalletPage />} />
            <Route path="privacy-consent" element={<PatientPrivacyConsent />} />
          </Route>

          <Route path="/partner" element={<PartnerLayout />}>
            <Route path="dashboard" element={<PartnerDashboard />} />
            <Route path="booking" element={<PartnerBooking />} />
            <Route path="make-booking" element={<PartnerMakeBooking />} />
            <Route path="bookings/edit/:id" element={<PartnerEditBooking />} />
            <Route path="wallet" element={<WalletPage />} />
          </Route>

          <Route path="/technician" element={<TechnicianLayout />}>
            <Route path="dashboard" element={<TechnicianDashboard />} />
            <Route path="edit-booking/:id" element={<TechnicianEditBooking />} />
            <Route path="wallet" element={<WalletPage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="locations" element={<AdminLocations />} />
            <Route path="service-groups" element={<AdminServiceGroups />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="price-rate-master" element={<AdminPriceRateMaster />} />
            <Route path="offers-master" element={<AdminOffersMaster />} />
            <Route path="slot-master" element={<AdminSlotMaster />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="bookings/edit/:id" element={<AdminEditBooking />} />
            <Route path="technician-summary-report" element={<AdminTechnicianSummaryReport />} />
            <Route path="make-booking" element={<AdminMakeBooking />} />
            <Route path="booking-report" element={<AdminBookingReport />} />
            <Route path="registration-types" element={<AdminRegistrationTypes />} />
            <Route path="service-providers" element={<AdminServiceProviders />} />
            <Route path="manage-users" element={<AdminManageUsers />} />
            <Route path="patients" element={<AdminPatients />} />
            <Route path="contact-inquiries" element={<AdminContactInquiries />} />
            <Route path="wallet" element={<WalletPage />} />
          </Route>

          <Route path="/channel-partner" element={<ChannelPartnerLayout />}>
            <Route path="dashboard" element={<ChannelPartnerDashboard />} />
            <Route path="registration" element={<ChannelPartnerPackages />} />
            <Route path="registration-form" element={<ChannelPartnerRegistration />} />
            <Route path="list" element={<ChannelPartnerFamilyList />} />
            <Route path="ai-vital/:memberId" element={<ChannelPartnerAiVital />} />
          </Route>

          {/* Alias for backend dashboard path "/channel-partner-dashboard" */}
          <Route path="/channel-partner-dashboard" element={<ChannelPartnerLayout />}>
            <Route index element={<ChannelPartnerDashboard />} />
            <Route path="registration" element={<ChannelPartnerPackages />} />
            <Route path="registration-form" element={<ChannelPartnerRegistration />} />
            <Route path="list" element={<ChannelPartnerFamilyList />} />
            <Route path="ai-vital/:memberId" element={<ChannelPartnerAiVital />} />
          </Route>

          {/* SuperAdmin Consent Management & Governance Portal */}
          <Route path="/superadmin" element={<SuperAdminLayout />}>
            <Route index element={<SuperAdminConsentManagement />} />
            <Route path="dashboard" element={<SuperAdminConsentManagement />} />
            <Route path="consents" element={<SuperAdminConsentManagement />} />
          </Route>

          {/* Dedicated Consultant Admin Portal (Strictly Isolated from Admin & SuperAdmin) */}
          <Route path="/consultant-admin" element={<ConsultantAdminLayout />}>
            <Route index element={<ConsultantAdminEvaluations />} />
            <Route path="evaluations" element={<ConsultantAdminEvaluations />} />
            <Route path="doctors" element={<ConsultantAdminManageDoctors />} />
          </Route>

          {/* Dedicated Technician Admin Portal (Strictly Isolated from Operations Admin) */}
          <Route path="/technician-admin" element={<TechnicianAdminLayout />}>
            <Route index element={<TechnicianAdminDashboard />} />
            <Route path="dashboard" element={<TechnicianAdminDashboard />} />
            <Route path="applications" element={<TechnicianAdminDashboard />} />
          </Route>

          {/* Consultant Clinical Evaluation Portal */}
          <Route path="/consultant" element={<ConsultantLayout />}>
            <Route index element={<ConsultantExamPortal />} />
            <Route path="exam" element={<ConsultantExamPortal />} />
            <Route path="dashboard" element={<ConsultantExamPortal />} />
          </Route>

          {/* Dedicated Accounts & Partner Billing Portal */}
          <Route path="/accounts" element={<AccountsLayout />}>
            <Route index element={<AccountsDashboard />} />
            <Route path="dashboard" element={<AccountsDashboard />} />
          </Route>
        </Routes>
      </Router>
    </HelmetProvider>
  );
}

export default App;
