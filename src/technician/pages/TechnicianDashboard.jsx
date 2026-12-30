import React, { useState, useEffect, useCallback } from 'react';

import { useNavigate } from 'react-router-dom';

import axiosInstance from '../../api/axiosInstance';

import { ENDPOINTS } from '../../api/endpoints';

import Pagination from '../../components/Pagination';

import TechnicianBookingCard from '../components/TechnicianBookingCard';

import { openRazorpayBookingCheckout } from '../../utils/razorpayCheckout';

// Native Capacitor bridge helpers (bypasses direct @capacitor/core import so web bundle never fails)
const isNativePlatform = () => {
  return typeof window !== 'undefined' 
    && typeof window.Capacitor !== 'undefined' 
    && typeof window.Capacitor.isNativePlatform === 'function' 
    && window.Capacitor.isNativePlatform();
};

const getNativeTracking = () => {
  if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins) {
    return window.Capacitor.Plugins.NativeTracking || null;
  }
  return null;
};

const mediaBaseURL = axiosInstance.defaults.baseURL.replace('/api', '/media');

function TechnicianDashboard() {

  const [viewMode, setViewMode] = useState('table');

  const navigate = useNavigate();

  const [globalSearch, setGlobalSearch] = useState('');

  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [bookings, setBookings] = useState([]);

  const [stats, setStats] = useState({ pending: 0, completed: 0 });

  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);

  const [totalPages, setTotalPages] = useState(1);

  const [showFilesModal, setShowFilesModal] = useState(false);

  const [selectedBookingForFiles, setSelectedBookingForFiles] = useState(null);

  const [selectedBookingServices, setSelectedBookingServices] = useState([]);

  const [selectedBookingPrescription, setSelectedBookingPrescription] = useState(null);

  const [activeTrackingBookingId, setActiveTrackingBookingId] = useState(() => {
    try {
      return localStorage.getItem('activeTrackingBookingId') || null;
    } catch (e) {
      return null;
    }
  });

  // Background geolocation tracking (Native Android Foreground GPS Service on APK, fallback to web on desktop)
  useEffect(() => {
    let watchId;

    if (!activeTrackingBookingId) return;

    const isNative = isNativePlatform();

    // On native mobile APK, NativeTracking (Foreground Service in Java) handles tracking
    // with non-reference-counted WakeLock, dedicated background looper, and 12s heartbeat.
    // We do NOT run web timers or duplicate watchers on native mobile.
    if (isNative) {
      return;
    }

    // Web Browser Fallback (when opened in Chrome / Safari on desktop / laptop)
    const pushLocation = async (lat, lng) => {
      try {
        const uId = sessionStorage.getItem('UserID') || localStorage.getItem('UserID');
        await axiosInstance.post(ENDPOINTS.TRACKING, {
          latitude: lat,
          longitude: lng,
          slot_booking: activeTrackingBookingId,
          timestamp: new Date().toISOString(),
          user: uId
        });
      } catch (err) {
        console.error('Error pushing location to server:', err);
      }
    };

    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        async (position) => {
          await pushLocation(position.coords.latitude, position.coords.longitude);
        },
        (error) => console.error('Geolocation error:', error),
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 6000 }
      );
    }

    const heartbeatInterval = setInterval(() => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => pushLocation(pos.coords.latitude, pos.coords.longitude),
          (err) => console.warn('Heartbeat GPS notice:', err),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }
    }, 20000);

    return () => {
      clearInterval(heartbeatInterval);
      if (watchId && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [activeTrackingBookingId]);

  const handleToggleTrack = (booking) => {
    const isNative = isNativePlatform();
    const bookingId = typeof booking === 'object' ? booking.id : booking;
    const bookingStatus = typeof booking === 'object' ? booking.status : null;
    const strBookingId = String(bookingId);

    // If case is already completed, do NOT allow starting tracking
    if ((bookingStatus === 'Completed' || bookingStatus === 'completed') && String(activeTrackingBookingId) !== strBookingId) {
      alert("This case is already marked as Completed. Location tracking cannot be started for completed cases.");
      return;
    }

    if (String(activeTrackingBookingId) === strBookingId) {
      if (isNative) {
        getNativeTracking()?.stopTracking()?.catch((err) => console.error('Error stopping native tracking:', err));
      }
      setActiveTrackingBookingId(null);
      localStorage.removeItem('activeTrackingBookingId');
      sessionStorage.removeItem('activeTrackingBookingId');
      alert("Live GPS tracking stopped.");
    } else {
      if (isNative) {
        const token = sessionStorage.getItem('Token') || localStorage.getItem('Token');
        const userId = sessionStorage.getItem('UserID') || localStorage.getItem('UserID');
        getNativeTracking()?.startTracking({
          bookingId: strBookingId,
          userId: String(userId || ''),
          token: String(token || '')
        }).catch((err) => console.error('Error starting native tracking:', err));
      }

      // Immediate seed location push via webview geolocation & axiosInstance as instant feedback
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            try {
              const uId = sessionStorage.getItem('UserID') || localStorage.getItem('UserID');
              await axiosInstance.post(ENDPOINTS.TRACKING, {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                slot_booking: strBookingId,
                timestamp: new Date().toISOString(),
                user: uId || undefined
              });
            } catch (e) {
              console.warn('Initial position push notice:', e);
            }
          },
          (err) => console.warn('Immediate location notice:', err),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      }

      setActiveTrackingBookingId(strBookingId);
      localStorage.setItem('activeTrackingBookingId', strBookingId);
      alert("Live GPS tracking started! Tracking will automatically stop when you click 'Mark as Completed'.");
    }
  };

  useEffect(() => {

    const handler = setTimeout(() => {

      setDebouncedSearch(globalSearch);

      setCurrentPage(1);

    }, 500);

    return () => clearTimeout(handler);

  }, [globalSearch]);

  useEffect(() => {

    fetchTechnicianData();

  }, [currentPage, debouncedSearch]);

  const handleViewFiles = async (booking) => {

    setSelectedBookingForFiles(booking);

    setShowFilesModal(true);

    setSelectedBookingServices([]);

    setSelectedBookingPrescription(null);

    try {

      const response = await axiosInstance.get(`${ENDPOINTS.BOOKING_DETAILS}/${booking.id}`);

      if (response.data.Success) {

        setSelectedBookingServices(response.data.Booking.services || []);

        setSelectedBookingPrescription(response.data.Booking.prescriptionFile);

      }

    } catch (error) {

      console.error("Error fetching booking details for files:", error);

    }

  };

  const handleFileUpload = async (e, type, id) => {

    const file = e.target.files[0];

    if (!file) return;

    const formData = new FormData();

    formData.append('file', file);

    formData.append('type', type);

    try {

      let endpoint = '';

      if (type === 'Prescription') {

        endpoint = `${ENDPOINTS.UPLOAD_PRESCRIPTION}/${id}`;

      } else {

        endpoint = `${ENDPOINTS.UPLOAD_FILE}/${id}`;

      }

      const response = await axiosInstance.post(endpoint, formData, {

        headers: { 'Content-Type': 'multipart/form-data' }

      });

      if (response.data.Success) {

        alert(`${type} file uploaded successfully`);

        handleViewFiles(selectedBookingForFiles);

        fetchTechnicianData();

      } else {

        alert(response.data.Message || 'Upload failed');

      }

    } catch (error) {

      console.error("Error uploading file:", error);

      alert('Error uploading file');

    }

  };

  const handleUpdateTestStatus = async (id) => {

    try {

      const response = await axiosInstance.post(`${ENDPOINTS.UPDATE_BOOKING_STATUS}/${id}`, {});

      if (response.data.Success) {

        alert('Test status updated to Completed!');

        // Guaranteed stop tracking when technician clicks "Mark as Completed"!
        const strId = String(id);
        const isCurrentTracked = !activeTrackingBookingId || String(activeTrackingBookingId) === strId;
        if (isCurrentTracked) {
          const isNative = isNativePlatform();
          if (isNative) {
            getNativeTracking()?.stopTracking()?.catch(() => {});
          }
          setActiveTrackingBookingId(null);
          localStorage.removeItem('activeTrackingBookingId');
          sessionStorage.removeItem('activeTrackingBookingId');
        }

        fetchTechnicianData();

      } else {

        alert(response.data.Message || 'Failed to update test status');

      }

    } catch (error) {

      console.error("Error updating test status:", error);

      alert('Error updating test status');

    }

  };

  const handleUpdatePaymentStatus = async (id) => {

    try {

      const response = await axiosInstance.post(`${ENDPOINTS.UPDATE_PAYMENT_STATUS}/${id}`, {});

      if (response.data.Success) {

        alert('Payment status updated to Paid!');

        fetchTechnicianData();

      } else {

        alert(response.data.Message || 'Failed to update payment status');

      }

    } catch (error) {

      console.error("Error updating payment status:", error);

      alert('Error updating payment status');

    }

  };

  const handlePayOnline = async (booking) => {
    await openRazorpayBookingCheckout({
      bookingId: booking.id,
      prefill: {
        name: booking.patientName && booking.patientName !== 'N/A' ? booking.patientName : '',
        contact: booking.phoneNo && booking.phoneNo !== 'N/A' ? booking.phoneNo : '',
      },
      onSuccess: () => {
        alert('Online payment completed successfully!');
        fetchTechnicianData();
      },
      onPending: () => {
        alert(`Payment submitted for Booking #${booking.id}. Status will update to Paid/Collected once Razorpay webhook confirms.`);
        fetchTechnicianData();
      },
      onDismiss: () => {
        // User closed Razorpay modal before completing payment
      },
      onError: (msg) => {
        alert(msg || 'Failed to complete online payment');
      },
    });
  };

  const fetchTechnicianData = async () => {

    try {

      setLoading(true);

      const technicianId = sessionStorage.getItem('UserID');

      const response = await axiosInstance.get(`${ENDPOINTS.TECHNICIAN_BOOKINGS}?technician_id=${technicianId}`, {

        params: { page: currentPage, search: debouncedSearch }

      });

      if (response.data.Success) {
        const loadedBookings = response.data.result.Bookings || [];
        setBookings(loadedBookings);

        // Auto-stop tracking if the currently tracked booking is already Completed in the database
        const savedTrackId = localStorage.getItem('activeTrackingBookingId') || activeTrackingBookingId;
        if (savedTrackId) {
          const trackedBooking = loadedBookings.find(b => String(b.id) === String(savedTrackId));
          if (trackedBooking && (trackedBooking.status === 'Completed' || trackedBooking.status === 'completed')) {
            const isNative = isNativePlatform();
            if (isNative) {
              getNativeTracking()?.stopTracking()?.catch(() => {});
            }
            setActiveTrackingBookingId(null);
            localStorage.removeItem('activeTrackingBookingId');
            sessionStorage.removeItem('activeTrackingBookingId');
          }
        }

        setStats({

          pending: response.data.result.PendingCases || 0,

          completed: response.data.result.CompletedCases || 0

        });

        if (response.data.total_pages) {

          setTotalPages(response.data.total_pages);

        } else {

          setTotalPages(1);

        }

      }

    } catch (error) {

      console.error("Error fetching technician data:", error);

    } finally {

      setLoading(false);

    }

  };

  const handleGlobalSearch = (e) => {

    setGlobalSearch(e.target.value);

  };

  const filteredBookings = bookings;

  const columns = [

    { key: 'patientId', label: 'PATIENT ID' },

    { key: 'phoneNo', label: 'PHONE NO.' },

    { key: 'patientName', label: 'PATIENT NAME' },

    { key: 'refNo', label: 'REF NO' },

    { key: 'bookingDate', label: 'BOOKING DATE' },

    { key: 'slot', label: 'SLOT' },

    { key: 'paymentMethod', label: 'PAYMENT METHOD' },

    { key: 'paymentStatus', label: 'PAYMENT STATUS' },

    { key: 'technician', label: 'TECHNICIAN' },

    { key: 'remarks', label: 'REMARKS' },

    { key: 'testStatus', label: 'TEST STATUS' },

    { key: 'files', label: 'FILES' },

    { key: 'tracking', label: 'TRACKING' },

    { key: 'actions', label: 'ACTIONS' },

    { key: 'collectPayment', label: 'COLLECT PAYMENT' }

  ];

  if (loading) {

    return <div className="flex justify-center items-center h-full text-[#233560] font-bold text-xl">Loading...</div>;

  }

  return (

    <div className='w-full'>

      {/* Search Bar & Stats */}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 bg-gray-50 rounded-xl p-2 md:p-0">

        <div className="relative w-full max-w-md">

          <input

            type="text"

            placeholder="Search cases..."

            value={globalSearch}

            onChange={handleGlobalSearch}

            className="w-full pl-10 pr-4 py-3 md:py-4 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00acc1] bg-white shadow-sm"

          />

          <i className="fas fa-search absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400"></i>

        </div>

        <div className="flex flex-col sm:flex-row w-full md:w-auto items-center gap-4 md:gap-6 justify-between md:justify-end">

          {/* View Toggle (Hidden on Mobile) */}

          <div className="hidden md:flex bg-white border border-gray-300 rounded-lg overflow-hidden shadow-sm h-10">

            <button

              onClick={() => setViewMode('table')}

              className={`cursor-pointer px-4 flex items-center ${viewMode === 'table' ? 'bg-gray-100 text-[#00acc1]' : 'text-gray-500 hover:bg-gray-50'}`}

              title="Table View"

            >

              <i className="fas fa-list"></i>

            </button>

            <button

              onClick={() => setViewMode('grid')}

              className={`cursor-pointer px-4 flex items-center border-l border-gray-300 ${viewMode === 'grid' ? 'bg-gray-100 text-[#00acc1]' : 'text-gray-500 hover:bg-gray-50'}`}

              title="Grid View"

            >

              <i className="fas fa-th-large"></i>

            </button>

          </div>

          {/* Stats Cards */}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-1 px-4 flex items-center gap-2">

              <div className="w-8 h-8 rounded-full bg-cyan-100 flex items-center justify-center text-cyan-500 text-xl">

                <i className="fas fa-clipboard-list"></i>

              </div>

              <div>

                <p className="text-gray-500 text-sm font-medium">Pending Cases</p>

                <h2 className="text-xl font-bold text-gray-800">{stats.pending}</h2>

              </div>

            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-1 px-4 flex items-center gap-2">

              <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-500 text-xl">

                <i className="fas fa-check-circle"></i>

              </div>

              <div>

                <p className="text-gray-500 text-sm font-medium">Completed</p>

                <h2 className="text-xl font-bold text-gray-800">{stats.completed}</h2>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* TABLE VIEW (Visible on Desktop if viewMode === 'table') */}

      <div className={`bg-white shadow-md rounded-2xl border border-gray-100 overflow-hidden hidden ${viewMode === 'table' ? 'md:block' : ''}`}>

        {/* <div className="px-6 py-5 border-b border-gray-100 bg-white">

          <h3 className="text-xl font-bold text-[#233560]">Allotted Cases</h3>

        </div> */}

        <div className="overflow-x-auto custom-scrollbar">

          <table className="min-w-full bg-white whitespace-nowrap text-sm">

            <thead className="bg-gray-50 text-gray-600 text-xs font-bold uppercase tracking-wider">

              <tr>

                {columns.map(col => (

                  <th key={col.key} className="py-4 px-6 text-left border-b border-gray-200">

                    {col.label}

                  </th>

                ))}

              </tr>

            </thead>

            <tbody className="text-gray-700 divide-y divide-gray-100">

              {filteredBookings.length === 0 ? (

                <tr>

                  <td colSpan={columns.length} className="py-8 text-center text-gray-500 font-medium">

                    No cases assigned to you.

                  </td>

                </tr>

              ) : (

                filteredBookings.map((booking) => (

                  <tr key={booking.id} className="hover:bg-blue-50/50 transition-colors duration-150">

                    <td className="py-4 px-6 font-semibold text-[#233560]">{booking.patientId}</td>

                    <td className="py-4 px-6">{booking.phoneNo}</td>

                    <td className="py-4 px-6 font-medium text-gray-900">{booking.patientName}</td>

                    <td className="py-4 px-6 text-gray-500">{booking.refNo}</td>

                    <td className="py-4 px-6">{booking.bookingDate}</td>

                    <td className="py-4 px-6 text-gray-600">{booking.slot}</td>

                    <td className="py-4 px-6">{booking.paymentMethod}</td>

                    <td className="py-4 px-6">

                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${booking.paymentStatus === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'

                        }`}>

                        {booking.paymentStatus}

                      </span>

                    </td>

                    <td className="py-4 px-6 font-medium">{booking.technician}</td>

                    <td className="py-4 px-6 text-gray-500">{booking.remarks}</td>

                    <td className="py-4 px-6">

                      {booking.status === 'Completed' ? (

                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">

                          completed

                        </span>

                      ) : (

                        <button

                          onClick={() => handleUpdateTestStatus(booking.id)}

                          className="px-3 py-1 rounded-xl text-xs font-bold bg-yellow-100 text-yellow-700 hover:bg-yellow-200 transition-colors flex flex-col items-center justify-center leading-tight mx-auto"

                        >

                          <span>pending</span>

                          <span className="text-[10px] font-normal tracking-tight">(click to complete)</span>

                        </button>

                      )}

                    </td>

                    <td className="py-4 px-6 text-[#00acc1]">

                      {booking.files > 0 ? (

                        <div onClick={() => handleViewFiles(booking)} className="flex items-center gap-1 cursor-pointer hover:underline">

                          <i className="fas fa-paperclip"></i> {booking.files}

                        </div>

                      ) : (

                        <div onClick={() => handleViewFiles(booking)} className="flex items-center gap-1 cursor-pointer hover:underline">

                          <i className="fas fa-paperclip"></i> Add

                        </div>

                      )}

                    </td>

                    <td className="py-4 px-6">
                      {booking.status !== 'Completed' ? (
                        <button
                          onClick={() => handleToggleTrack(booking)}
                          className={`px-3 py-1.5 rounded font-bold text-xs transition-colors flex items-center gap-1 border ${
                            String(activeTrackingBookingId) === String(booking.id) ? 'bg-green-50 text-green-700 border-green-200' : 'bg-blue-50 text-blue-600 border-transparent hover:bg-blue-100'
                          }`}
                        >
                          <i className={`fas ${String(activeTrackingBookingId) === String(booking.id) ? 'fa-spinner fa-spin' : 'fa-map-marker-alt'}`}></i>
                          {String(activeTrackingBookingId) === String(booking.id) ? 'Tracking Active' : 'Start Tracking'}
                        </button>
                      ) : (
                        <span className="text-gray-400 text-xs font-semibold flex items-center gap-1">
                          <i className="fas fa-check"></i> Completed
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6">

                      <button

                        onClick={() => navigate(`/technician/edit-booking/${booking.id}`)}

                        className="text-blue-600 hover:text-blue-800 font-bold text-sm transition-colors uppercase tracking-wide cursor-pointer"

                      >

                        Edit

                      </button>

                    </td>

                    <td className="py-4 px-6">

                      {booking.paymentStatus !== 'Paid' ? (

                        <div className="flex flex-col sm:flex-row gap-1.5">

                          <button

                            onClick={() => handleUpdatePaymentStatus(booking.id)}

                            className="bg-[#00acc1] hover:bg-[#0097a7] text-white px-3 py-2 rounded font-bold text-xs transition-colors shadow-sm flex-1 text-center cursor-pointer whitespace-nowrap"

                          >

                            Collect Cash

                          </button>

                          <button

                            onClick={() => handlePayOnline(booking)}

                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded font-bold text-xs transition-colors shadow-sm flex-1 text-center cursor-pointer whitespace-nowrap"

                          >

                            Pay Online

                          </button>

                        </div>

                      ) : (

                        <span className="text-green-600 font-bold text-sm w-full text-center block">Collected</span>

                      )}

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        <Pagination

          currentPage={currentPage}

          totalPages={totalPages}

          onPageChange={(page) => setCurrentPage(page)}

        />

      </div>

      {/* GRID VIEW (Visible on Mobile Always, Visible on Desktop if viewMode === 'grid') */}

      <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 ${viewMode === 'table' ? 'md:hidden' : ''}`}>

        {loading ? (

          <div className="col-span-full py-8 text-center text-[#233560] font-bold text-xl">Loading...</div>

        ) : filteredBookings.length === 0 ? (

          <div className="col-span-full py-8 text-center text-gray-500 font-medium">No cases assigned to you.</div>

        ) : (

          filteredBookings.map((booking) => (

            <TechnicianBookingCard

              key={booking.id}

              booking={booking}

              onUpdateTestStatus={handleUpdateTestStatus}

              onViewFiles={handleViewFiles}

              onUpdatePaymentStatus={handleUpdatePaymentStatus}

              onPayOnline={handlePayOnline}

              onToggleTrack={() => handleToggleTrack(booking)}

              isActiveTracking={String(activeTrackingBookingId) === String(booking.id)}

            />

          ))

        )}

      </div>

      {viewMode === 'grid' && totalPages > 1 && (

        <div className="mt-6 shadow-md rounded-xl overflow-hidden border border-gray-100 md:hidden block">

          <Pagination

            currentPage={currentPage}

            totalPages={totalPages}

            onPageChange={(page) => setCurrentPage(page)}

          />

        </div>

      )}

      {/* Files Modal */}

      {showFilesModal && (

        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-2 md:p-0" onClick={() => setShowFilesModal(false)}>

          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden max-h-[90vh] md:max-h-[90vh] h-[95vh] md:h-auto flex flex-col my-4" onClick={(e) => e.stopPropagation()}>

            <div className="px-6 py-4 flex flex-col overflow-y-auto custom-scrollbar">

              <h2 className="text-2xl font-bold text-[#233560] mb-4">Files</h2>

              {/* Prescription Section */}

              <div className="mb-6">

                <div className="flex flex-col md:flex-row items-start md:items-center gap-4">

                  {selectedBookingPrescription ? (

                    <div className="flex flex-col md:flex-row items-start md:items-center gap-4 w-full md:w-auto">

                      <a href={`${mediaBaseURL}/${selectedBookingPrescription}`} target="_blank" rel="noreferrer" className="w-full md:w-auto text-center bg-[#ffca28] hover:bg-[#ffc107] text-white font-bold py-2 px-6 rounded uppercase shadow-sm inline-block">

                        View Prescription

                      </a>

                      <label className="w-full md:w-auto text-center cursor-pointer border border-[#00acc1] text-[#00acc1] px-4 py-2 rounded-md hover:bg-cyan-50 font-bold text-sm uppercase">

                        Change Prescription

                        <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'Prescription', selectedBookingForFiles.id)} />

                      </label>

                    </div>

                  ) : (

                    <label className="w-full md:w-auto text-center cursor-pointer bg-[#00acc1] text-white px-6 py-2 rounded-md hover:bg-[#0097a7] font-bold uppercase shadow-sm">

                      Upload Prescription

                      <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'Prescription', selectedBookingForFiles.id)} />

                    </label>

                  )}

                </div>

              </div>

              {/* Service Files Section */}

              <div className="mb-6">

                <h3 className="text-xl font-semibold text-[#233560] mb-2">Service Files</h3>

                <div className="border border-gray-200 rounded min-h-[192px] w-full bg-gray-50 flex flex-col gap-4 p-4 overflow-y-auto">

                  {selectedBookingServices.length > 0 ? selectedBookingServices.map(svc => (

                    <div key={svc.id} className="w-full">

                      <div className="flex justify-between items-center mb-2">

                        <span className="font-bold text-[#233560]">{svc.service}</span>

                        <label className="cursor-pointer border border-[#00acc1] text-[#00acc1] px-3 py-1 rounded hover:bg-cyan-50 font-bold text-xs uppercase">

                          {svc.serviceFiles && svc.serviceFiles.length > 0 ? 'Update Service File' : 'Upload Service File'}

                          <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'Service', svc.id)} />

                        </label>

                      </div>

                      {svc.serviceFiles && svc.serviceFiles.length > 0 ? (

                        <div className="flex flex-col gap-4">

                          {svc.serviceFiles.map((file, idx) => (

                            <div key={`svc-${svc.id}-${idx}`} className="h-[400px] border rounded overflow-hidden relative">

                              <div className="absolute top-0 left-0 bg-[#233560] text-white text-xs px-2 py-1 font-bold z-10 rounded-br">{svc.bodyPart || svc.service} {idx > 0 ? `(${idx + 1})` : ''}</div>

                              <iframe src={`${mediaBaseURL}/${encodeURIComponent(file)}?t=${new Date().getTime()}`} className="w-full h-full border-none" title={`Service File ${svc.bodyPart || svc.service} ${idx}`} />

                            </div>

                          ))}

                        </div>

                      ) : (

                        <div className="text-gray-400 font-medium text-sm p-4 border rounded border-dashed text-center">No service file for {svc.service}</div>

                      )}

                    </div>

                  )) : <div className="text-gray-400 font-medium text-sm flex items-center justify-center h-full">Loading services...</div>}

                </div>

              </div>

              {/* Report Files Section */}

              <div className="mb-6">

                <h3 className="text-xl font-semibold text-[#233560] mb-2">Report Files</h3>

                <div className="border border-gray-200 rounded min-h-[192px] w-full bg-gray-50 flex flex-col gap-4 p-4 overflow-y-auto">

                  {selectedBookingServices.length > 0 ? selectedBookingServices.map(svc => (

                    <div key={svc.id} className="w-full">

                      <div className="flex justify-between items-center mb-2">

                        <span className="font-bold text-[#233560]">{svc.service}</span>

                        <label className="cursor-pointer border border-[#00acc1] text-[#00acc1] px-3 py-1 rounded hover:bg-cyan-50 font-bold text-xs uppercase">

                          {svc.reportFiles && svc.reportFiles.length > 0 ? 'Update Report File' : 'Upload Report File'}

                          <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'Report', svc.id)} />

                        </label>

                      </div>

                      {svc.reportFiles && svc.reportFiles.length > 0 ? (

                        <div className="flex flex-col gap-4">

                          {svc.reportFiles.map((file, idx) => (

                            <div key={`rep-${svc.id}-${idx}`} className="h-[400px] border rounded overflow-hidden relative">

                              <div className="absolute top-0 left-0 bg-[#233560] text-white text-xs px-2 py-1 font-bold z-10 rounded-br">{svc.bodyPart || svc.service} {idx > 0 ? `(${idx + 1})` : ''}</div>

                              <iframe src={`${mediaBaseURL}/${encodeURIComponent(file)}?t=${new Date().getTime()}`} className="w-full h-full border-none" title={`Report File ${svc.bodyPart || svc.service} ${idx}`} />

                            </div>

                          ))}

                        </div>

                      ) : (

                        <div className="text-gray-400 font-medium text-sm p-4 border rounded border-dashed text-center">No report file for {svc.service}</div>

                      )}

                    </div>

                  )) : <div className="text-gray-400 font-medium text-sm flex items-center justify-center h-full">Loading services...</div>}

                </div>

              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">

                <button

                  onClick={() => setShowFilesModal(false)}

                  className="px-6 py-2 border border-gray-300 text-[#233560] font-bold rounded hover:bg-gray-50 transition-colors uppercase shadow-sm"

                >

                  Close

                </button>

              </div>

            </div>

          </div>

        </div>

      )}

    </div>

  );

}

export default TechnicianDashboard;

