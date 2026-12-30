import React, { useState, useEffect } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';

export const EMPTY_BOOKING_FILTERS = {
  fromDate: '',
  toDate: '',
  status: '',
  technicianId: '',
  userType: '',
  locationId: '',
  paymentStatus: '',
  paymentMethod: '',
  serviceGroupId: '',
};

const formatDateInput = (dateObj) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const unwrapArray = (res) => {
  const data = res?.data;
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  if (Array.isArray(data.result)) return data.result;
  return [];
};

function BookingFiltersBar({
  filters,
  onFilterChange,
  onBatchFilterChange,
  onReset,
  showDateFilters = true,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search by name, ID, or phone...',
}) {
  const [locations, setLocations] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [serviceGroups, setServiceGroups] = useState([]);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadFilterOptions = async () => {
      try {
        const [locRes, sgRes, techRes] = await Promise.all([
          axiosInstance.get(ENDPOINTS.LOCATIONS, { params: { page_size: 1000 } }).catch(() => ({ data: [] })),
          axiosInstance.get(ENDPOINTS.SERVICE_GROUPS, { params: { page_size: 1000 } }).catch(() => ({ data: [] })),
          axiosInstance.get(ENDPOINTS.USERS, { params: { user_type: 'Technician', page_size: 1000 } }).catch(() => ({ data: [] })),
        ]);
        if (!mounted) return;
        setLocations(unwrapArray(locRes).filter((item) => item.is_active !== false));
        setServiceGroups(unwrapArray(sgRes).filter((item) => item.is_active !== false));
        setTechnicians(unwrapArray(techRes));
      } catch (err) {
        console.error('Failed to load filter dropdown options', err);
      }
    };
    loadFilterOptions();
    return () => {
      mounted = false;
    };
  }, []);

  const applyDatePreset = (preset) => {
    const today = new Date();
    const todayStr = formatDateInput(today);

    if (preset === 'today') {
      onBatchFilterChange({ fromDate: todayStr, toDate: todayStr });
      return;
    }
    if (preset === 'week') {
      const start = new Date(today);
      const day = start.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      start.setDate(start.getDate() + diffToMonday);
      onBatchFilterChange({ fromDate: formatDateInput(start), toDate: todayStr });
      return;
    }
    if (preset === 'month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      onBatchFilterChange({ fromDate: formatDateInput(start), toDate: todayStr });
      return;
    }
    onBatchFilterChange({ fromDate: '', toDate: '' });
  };

  const activeFilterCount = Object.values(filters).filter((v) => v !== '' && v !== null && v !== undefined).length;
  const hasAnyActive = activeFilterCount > 0 || Boolean(searchValue);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsFiltersOpen((prev) => !prev)}
            aria-expanded={isFiltersOpen}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
              isFiltersOpen || activeFilterCount > 0
                ? 'bg-[#00acc1]/10 border-[#00acc1] text-[#008ba3]'
                : 'bg-white border-gray-300 text-gray-700 hover:border-[#00acc1] hover:text-[#00acc1]'
            }`}
          >
            <i className="fas fa-filter text-xs"></i>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 text-xs font-bold rounded-full bg-[#00acc1] text-white leading-none">
                {activeFilterCount}
              </span>
            )}
            <i className={`fas fa-chevron-down text-[10px] transition-transform duration-200 ${isFiltersOpen ? 'rotate-180' : ''}`}></i>
          </button>

          {hasAnyActive && (
            <button
              type="button"
              onClick={onReset}
              className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
            >
              <i className="fas fa-times-circle"></i> Clear Filters
            </button>
          )}
        </div>

        {typeof onSearchChange === 'function' && (
          <div className="relative w-full sm:w-64">
            <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs"></i>
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue || ''}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-[#00acc1]"
            />
          </div>
        )}
      </div>

      {isFiltersOpen && (
        <div className="pt-3 border-t border-gray-100 space-y-3">
          {showDateFilters && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-500 mr-1">Quick Dates:</span>
              <button
                type="button"
                onClick={() => applyDatePreset('today')}
                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:border-[#00acc1] hover:text-[#00acc1] text-gray-600 bg-gray-50 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('week')}
                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:border-[#00acc1] hover:text-[#00acc1] text-gray-600 bg-gray-50 transition-colors cursor-pointer"
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('month')}
                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:border-[#00acc1] hover:text-[#00acc1] text-gray-600 bg-gray-50 transition-colors cursor-pointer"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('all')}
                className="px-2.5 py-1 text-xs font-semibold rounded-md border border-gray-200 hover:border-[#00acc1] hover:text-[#00acc1] text-gray-600 bg-gray-50 transition-colors cursor-pointer"
              >
                All Time
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {showDateFilters && (
          <>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">From Date</label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => onFilterChange('fromDate', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#00acc1]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">To Date</label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => onFilterChange('toDate', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#00acc1]"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Booking Status</label>
          <select
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Booked">Confirmed (Booked)</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Technician</label>
          <select
            value={filters.technicianId}
            onChange={(e) => onFilterChange('technicianId', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Technicians</option>
            <option value="unassigned">Unassigned Only</option>
            <option value="assigned">Assigned Only</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name || t.user_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Booking Source</label>
          <select
            value={filters.userType}
            onChange={(e) => onFilterChange('userType', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Sources</option>
            <option value="Patient">Patient</option>
            <option value="Partner">Partner</option>
            <option value="Corporate">Corporate</option>
            <option value="Admin">Admin</option>
            <option value="SuperAdmin">SuperAdmin</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Location</label>
          <select
            value={filters.locationId}
            onChange={(e) => onFilterChange('locationId', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.location_id} value={loc.location_id}>
                {loc.location_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Payment Status</label>
          <select
            value={filters.paymentStatus}
            onChange={(e) => onFilterChange('paymentStatus', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Payment Method</label>
          <select
            value={filters.paymentMethod}
            onChange={(e) => onFilterChange('paymentMethod', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Methods</option>
            <option value="ONLINE">Online</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="PAY LATER">Pay Later</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 mb-1">Service Group</label>
          <select
            value={filters.serviceGroupId}
            onChange={(e) => onFilterChange('serviceGroupId', e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
          >
            <option value="">All Service Groups</option>
            {serviceGroups.map((sg) => (
              <option key={sg.service_group_id} value={sg.service_group_id}>
                {sg.service_group_name}
              </option>
            ))}
          </select>
        </div>
      </div>
        </div>
      )}
    </div>
  );
}

export default BookingFiltersBar;
