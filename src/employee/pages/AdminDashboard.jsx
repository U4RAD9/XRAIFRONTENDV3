import React, { useState, useEffect } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import Pagination from '../../components/Pagination';
import BookingMapTracking from '../../components/BookingMapTracking';
import BookingFiltersBar, { EMPTY_BOOKING_FILTERS } from '../components/BookingFiltersBar';

function AdminDashboard() {
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState({
    PendingBookings: 0,
    ConfirmedBookings: 0,
    BookingInProgress: 0,
    BookingPerformed: 0,
    ReportFilesUploaded: 0,
    ServiceFilesUploaded: 0
  });
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedBookingDetails, setSelectedBookingDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [trackingBookingId, setTrackingBookingId] = useState(null);

  const handleTrack = (bookingId) => {
    setTrackingBookingId(bookingId);
    setShowTrackingModal(true);
  };
  
  // Filter state initialized empty to show all-time data by default
  const [filters, setFilters] = useState(EMPTY_BOOKING_FILTERS);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const handleBatchFilterChange = (partial) => {
    setFilters((prev) => ({ ...prev, ...partial }));
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setFilters(EMPTY_BOOKING_FILTERS);
    setSearchTerm('');
    setDebouncedSearch('');
    setCurrentPage(1);
  };

  const toggleStatusCardFilter = (statusVal) => {
    setFilters((prev) => ({
      ...prev,
      status: prev.status === statusVal ? '' : statusVal,
    }));
    setCurrentPage(1);
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  useEffect(() => {
    fetchStats();
  }, [
    filters.fromDate,
    filters.toDate,
    filters.technicianId,
    filters.userType,
    filters.locationId,
    filters.paymentStatus,
    filters.paymentMethod,
    filters.serviceGroupId,
    debouncedSearch,
  ]);

  useEffect(() => {
    fetchBookings();
  }, [filters, currentPage, debouncedSearch]);

  const buildFilterParams = (includePaginationAndStatus = true) => {
    const params = {};
    if (filters.fromDate) params.FromDate = filters.fromDate;
    if (filters.toDate) params.ToDate = filters.toDate;
    if (filters.technicianId) params.technician_id = filters.technicianId;
    if (filters.userType) params.user_type = filters.userType;
    if (filters.locationId) params.location_id = filters.locationId;
    if (filters.paymentStatus) params.payment_status = filters.paymentStatus;
    if (filters.paymentMethod) params.payment_method = filters.paymentMethod;
    if (filters.serviceGroupId) params.service_group_id = filters.serviceGroupId;
    if (debouncedSearch) params.search = debouncedSearch;

    if (includePaginationAndStatus) {
      params.page = currentPage;
      if (filters.status) params.status = filters.status;
    }
    return params;
  };

  const fetchStats = async () => {
    try {
      const res = await axiosInstance.get(ENDPOINTS.DASHBOARD_STATS, {
        params: buildFilterParams(false),
      });
      if (res.data.Success) {
        setStats(res.data.result);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard stats', err);
    }
  };

  const fetchBookings = async () => {
    setLoadingBookings(true);
    try {
      const res = await axiosInstance.get(ENDPOINTS.ALL_BOOKINGS, {
        params: buildFilterParams(true),
      });
      const data = res.data.results || res.data.result || res.data;
      if (res.data.total_pages) {
        setTotalPages(res.data.total_pages);
      } else {
        setTotalPages(1);
      }
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch admin bookings', err);
    } finally {
      setLoadingBookings(false);
    }
  };

  const handleViewDetails = async (id) => {
    setShowDetailsModal(true);
    setLoadingDetails(true);
    setSelectedBookingDetails(null);
    try {
      const response = await axiosInstance.get(`${ENDPOINTS.BOOKING_DETAILS}/${id}`);
      if (response.data.Success) {
        setSelectedBookingDetails(response.data.Booking);
      } else {
        alert("Failed to fetch details.");
        setShowDetailsModal(false);
      }
    } catch (err) {
      console.error('Failed to fetch details:', err);
      alert("Error fetching details.");
      setShowDetailsModal(false);
    } finally {
      setLoadingDetails(false);
    }
  };

  // The filtering is now handled server-side

  return (
    <div className="space-y-6">
      
      {/* Filters Bar */}
      <BookingFiltersBar
        filters={filters}
        onFilterChange={handleFilterChange}
        onBatchFilterChange={handleBatchFilterChange}
        onReset={handleResetFilters}
      />

      {/* Metrics Grid (click a card to filter bookings by status) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <button
          type="button"
          onClick={() => toggleStatusCardFilter('Pending')}
          className={`text-left bg-white rounded-xl shadow-sm p-4 flex items-center justify-between transition-all cursor-pointer border ${
            filters.status === 'Pending' ? 'border-orange-500 ring-2 ring-orange-200' : 'border-gray-100 hover:border-orange-200'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Booking Pending</p>
            <h3 className="text-2xl font-bold text-gray-800 mt-1">{stats.PendingBookings}</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
            <i className="fas fa-clock"></i>
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusCardFilter('Booked')}
          className={`text-left bg-white rounded-xl shadow-sm p-4 flex items-center justify-between transition-all cursor-pointer border ${
            filters.status === 'Booked' ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-100 hover:border-blue-200'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Confirmed</p>
            <h3 className="text-2xl font-bold text-gray-800 mt-1">{stats.ConfirmedBookings}</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
            <i className="fas fa-check-circle"></i>
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusCardFilter('In Progress')}
          className={`text-left bg-white rounded-xl shadow-sm p-4 flex items-center justify-between transition-all cursor-pointer border ${
            filters.status === 'In Progress' ? 'border-purple-500 ring-2 ring-purple-200' : 'border-gray-100 hover:border-purple-200'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">In Progress</p>
            <h3 className="text-2xl font-bold text-gray-800 mt-1">{stats.BookingInProgress}</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600">
            <i className="fas fa-spinner"></i>
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleStatusCardFilter('Completed')}
          className={`text-left bg-white rounded-xl shadow-sm p-4 flex items-center justify-between transition-all cursor-pointer border ${
            filters.status === 'Completed' ? 'border-green-500 ring-2 ring-green-200' : 'border-gray-100 hover:border-green-200'
          }`}
        >
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Performed</p>
            <h3 className="text-2xl font-bold text-gray-800 mt-1">{stats.BookingPerformed}</h3>
          </div>
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
            <i className="fas fa-clipboard-check"></i>
          </div>
        </button>

      </div>

      {/* Bookings Table */}
      <div className="bg-white shadow-lg rounded-xl overflow-hidden border border-gray-100">
        <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
          <h2 className="text-xl font-bold text-gray-800">All Bookings (SlotBookingMaster)</h2>
          <div className="relative">
            <i className="fas fa-search absolute left-3 top-3 text-gray-400"></i>
            <input 
              type="text" 
              placeholder="Search by name, ID, or phone..." 
              className="pl-10 pr-4 py-2 rounded-lg w-72 border border-gray-300 focus:outline-none focus:border-[#00acc1] focus:ring-1 focus:ring-[#00acc1] transition-all bg-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white">
            <thead className="bg-gray-100 text-gray-600 text-sm uppercase tracking-wider">
              <tr>
                <th className="py-4 px-6 text-left font-bold">ID</th>
                <th className="py-4 px-6 text-left font-bold">Date/Time</th>
                <th className="py-4 px-6 text-left font-bold">Patient Details</th>
                <th className="py-4 px-6 text-left font-bold">Location</th>
                <th className="py-4 px-6 text-left font-bold">Payment</th>
                <th className="py-4 px-6 text-left font-bold">Technician</th>
                <th className="py-4 px-6 text-left font-bold">Status</th>
                <th className="py-4 px-6 text-center font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 divide-y divide-gray-100">
              {loadingBookings ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-gray-500 font-semibold">
                    <i className="fas fa-spinner fa-spin mr-2"></i> Loading data...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-gray-500 font-semibold">No bookings found.</td>
                </tr>
              ) : (
                bookings.map((booking, idx) => {
                  const isUnassigned = !booking.technician || booking.technician === 'Not Assigned' || booking.technician === 'Unassigned' || booking.technician === '-' || booking.technician === 'N/A' || (typeof booking.technician === 'string' && booking.technician.trim() === '');
                  return (
                  <tr key={idx} className={`transition duration-150 ${isUnassigned ? 'bg-[#00acc1]/15 hover:bg-[#00acc1]/25 border-l-4 border-[#00acc1]' : 'hover:bg-blue-50/50 border-l-4 border-transparent'}`}>
                    <td className="py-4 px-6 font-semibold text-[#00acc1]">#{booking.id}</td>
                    <td className="py-4 px-6 text-sm">{booking.date} {booking.time}</td>
                    <td className="py-4 px-6">
                      <div className="font-bold text-gray-800">{booking.patientName}</div>
                      <div className="text-xs text-gray-500 mt-1"><i className="fas fa-phone-alt mr-1"></i> {booking.phoneNo}</div>
                    </td>
                    <td className="py-4 px-6 text-sm">
                      <div>{booking.address || 'N/A'}</div>
                      {booking.locationName && booking.locationName !== 'N/A' && (
                        <div className="text-xs text-[#00acc1] font-semibold mt-0.5">{booking.locationName}</div>
                      )}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-bold text-gray-800">₹{booking.amount}</div>
                      <div className="text-xs text-gray-500 mt-1">{booking.paymentMethod}</div>
                    </td>
                    <td className="py-4 px-6 font-semibold">
                      {isUnassigned ? (
                        <span className="text-white bg-[#00acc1] px-2 py-1 rounded-md text-xs font-bold shadow-sm flex inline-flex items-center gap-1"><i className="fas fa-exclamation-circle"></i> Unassigned</span>
                      ) : (
                        booking.technician
                      )}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        booking.status === 'Booked' ? 'bg-blue-100 text-blue-700' : 
                        booking.status === 'Completed' ? 'bg-green-100 text-green-700' : 
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {booking.status || 'Pending'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex justify-center gap-2">
                        <button 
                          onClick={() => handleViewDetails(booking.id)}
                          className="text-indigo-600 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded text-sm font-semibold transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button 
                          onClick={() => handleTrack(booking.id)}
                          className="text-blue-600 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded text-sm font-semibold transition-colors cursor-pointer flex items-center gap-1"
                          title="View Live Route"
                        >
                          <i className="fas fa-route"></i> Track
                        </button>
                      </div>
                    </td>
                  </tr>
                )})
              )}
            </tbody>
          </table>
        </div>
        
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-gray-100 flex justify-center bg-gray-50/50">
            <Pagination 
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Tracking Modal */}
      {showTrackingModal && trackingBookingId && (
        <BookingMapTracking 
          bookingId={trackingBookingId} 
          onClose={() => setShowTrackingModal(false)} 
        />
      )}

      {/* Details Modal */}
      {showDetailsModal && (
        <div className="fixed inset-0 z-50 flex justify-center items-center p-4 overflow-hidden" onClick={() => setShowDetailsModal(false)}>
          {/* Overlay Background */}
          <div className="absolute inset-0 bg-slate-900/30"></div>
          
          {/* Glowing Ambient Orbs for Glassmorphism Effect */}
          <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-cyan-400/40 rounded-full blur-[100px] pointer-events-none"></div>
          <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-indigo-500/30 rounded-full blur-[100px] pointer-events-none"></div>

          {/* Main Glass Modal */}
          <div className="relative bg-white/20 backdrop-blur-2xl border border-white/50 rounded-3xl shadow-[0_8px_32px_0_rgba(31,38,135,0.15)] w-full max-w-3xl overflow-hidden max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-8 py-8 flex flex-col overflow-y-auto custom-scrollbar">
              <h2 className="text-3xl font-extrabold text-slate-800 mb-6 drop-shadow-sm tracking-tight">Booking Details</h2>
              
              {loadingDetails ? (
                <div className="py-12 text-center text-gray-700 font-semibold">
                  <i className="fas fa-spinner fa-spin mr-2"></i> Loading details...
                </div>
              ) : selectedBookingDetails ? (
                <div className="space-y-6">
                  {/* Patient Info */}
                  <div className="bg-white/30 backdrop-blur-lg p-5 rounded-2xl border border-white/60 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-800 mb-3 border-b border-white/50 pb-2">
                      <i className="fas fa-user-injured text-cyan-600 mr-2 drop-shadow-sm"></i>Patient Details
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-700">
                      <div><span className="text-sm font-semibold opacity-80">Name:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.patient.patientName}</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Phone:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.patient.phoneNo}</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Age/Gender:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.patient.age} / {selectedBookingDetails.patient.gender}</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Email:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.patient.email}</span></div>
                      <div className="md:col-span-2"><span className="text-sm font-semibold opacity-80">Address:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.patient.address}</span></div>
                    </div>
                  </div>

                  {/* Booking Info */}
                  <div className="bg-white/30 backdrop-blur-lg p-5 rounded-2xl border border-white/60 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-800 mb-3 border-b border-white/50 pb-2">
                      <i className="fas fa-calendar-check text-cyan-600 mr-2 drop-shadow-sm"></i>Booking Info
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-700">
                      <div><span className="text-sm font-semibold opacity-80">ID:</span> <span className="font-bold text-[#00acc1]">#{selectedBookingDetails.id}</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Date & Slot:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.visit_date} ({selectedBookingDetails.slot_name})</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Location:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.location_name}</span></div>
                      <div><span className="text-sm font-semibold opacity-80">Payment:</span> <span className="font-bold text-slate-900">{selectedBookingDetails.payment_mode}</span></div>
                    </div>
                  </div>

                  {/* Services */}
                  <div className="bg-white/30 backdrop-blur-lg p-5 rounded-2xl border border-white/60 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-800 mb-3 border-b border-white/50 pb-2">
                      <i className="fas fa-stethoscope text-indigo-600 mr-2 drop-shadow-sm"></i>Services
                    </h3>
                    {selectedBookingDetails.services && selectedBookingDetails.services.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="text-slate-700 uppercase font-bold tracking-wider text-xs">
                            <tr>
                              <th className="pb-3 border-b border-white/40">Group</th>
                              <th className="pb-3 border-b border-white/40">Service</th>
                              <th className="pb-3 border-b border-white/40 text-right">Price</th>
                            </tr>
                          </thead>
                          <tbody className="text-slate-800">
                            {selectedBookingDetails.services.map((svc, index) => (
                              <tr key={index} className="border-b border-white/30 last:border-0">
                                <td className="py-3">{svc.service}</td>
                                <td className="py-3 font-semibold">{svc.bodyPart}</td>
                                <td className="py-3 text-right font-bold text-teal-700">₹{svc.netPayable}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        
                        <div className="mt-5 flex flex-col items-end text-sm">
                           <div className="flex justify-between w-56 text-slate-700 mb-1">
                             <span className="font-semibold opacity-80">Subtotal:</span>
                             <span className="font-bold text-slate-900">₹{parseFloat(selectedBookingDetails.gross_amount || selectedBookingDetails.services.reduce((acc, svc) => acc + (parseFloat(svc.netPayable) || 0), 0)).toFixed(2)}</span>
                           </div>
                           
                           {/* Calculate discount if gross_amount is greater than amount */}
                           {(selectedBookingDetails.gross_amount && selectedBookingDetails.amount && parseFloat(selectedBookingDetails.gross_amount) > parseFloat(selectedBookingDetails.amount)) ? (
                             <div className="flex justify-between w-56 text-teal-700 mb-1">
                               <span className="font-semibold opacity-80">Discount {selectedBookingDetails.offer_name || selectedBookingDetails.coupon_code ? `(${selectedBookingDetails.offer_name || selectedBookingDetails.coupon_code})` : ''}:</span>
                               <span className="font-bold">-₹{(parseFloat(selectedBookingDetails.gross_amount) - parseFloat(selectedBookingDetails.amount)).toFixed(2)}</span>
                             </div>
                           ) : ((selectedBookingDetails.coupon_code || selectedBookingDetails.discount_amount || selectedBookingDetails.discount > 0) && (
                             <div className="flex justify-between w-56 text-teal-700 mb-1">
                               <span className="font-semibold opacity-80">Discount {selectedBookingDetails.coupon_code ? `(${selectedBookingDetails.coupon_code})` : ''}:</span>
                               <span className="font-bold">-₹{parseFloat(selectedBookingDetails.discount_amount || selectedBookingDetails.discount || 0).toFixed(2)}</span>
                             </div>
                           ))}

                           <div className="flex justify-between w-56 text-slate-900 font-black border-t border-white/50 pt-3 mt-2">
                             <span>Final Price:</span>
                             <span className="text-[#00acc1] text-xl drop-shadow-sm">₹{parseFloat(selectedBookingDetails.amount || selectedBookingDetails.gross_amount || selectedBookingDetails.services.reduce((acc, svc) => acc + (parseFloat(svc.netPayable) || 0), 0)).toFixed(2)}</span>
                           </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-slate-600 font-medium italic">No services listed.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center text-red-600 font-semibold bg-white/40 p-4 rounded-xl border border-white/50">
                  Failed to load details.
                </div>
              )}
              
              <div className="mt-8 pt-4 border-t border-white/50 flex justify-end">
                <button 
                  onClick={() => setShowDetailsModal(false)} 
                  className="px-8 py-2.5 bg-white/40 backdrop-blur-sm border border-white/80 text-slate-800 font-black rounded-xl hover:bg-white/60 hover:shadow-lg transition-all duration-300 uppercase tracking-wider shadow-sm"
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

export default AdminDashboard;
