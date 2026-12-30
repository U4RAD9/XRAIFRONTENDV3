import React, { useState, useEffect, useCallback } from 'react';
import Modal from '../components/Modal';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import Pagination from '../../components/Pagination';

const USER_TYPE_OPTIONS = [
  'SuperAdmin',
  'Admin',
  'Accounts',
  'Technician Admin',
  'Consultant Admin',
  'Consultant',
  'Technician',
  'Patient',
  'Partner',
  'Corporate',
];

function AdminManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [currentUser, setCurrentUser] = useState({ id: null, username: '', fullName: '', password: '', mobile: '', userType: 'Patient', gender: '', isActive: true });
  const [isEditing, setIsEditing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    fetchUsers();
  }, [currentPage, debouncedSearch, userTypeFilter, statusFilter, genderFilter, fromDate, toDate]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        search: debouncedSearch,
      };
      if (userTypeFilter) params.user_type = userTypeFilter;
      if (statusFilter !== '') params.is_active = statusFilter;
      if (genderFilter) params.gender = genderFilter;
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;

      const res = await axiosInstance.get(ENDPOINTS.USERS, { params });
      
      const data = res.data.results || res.data;
      if (res.data.total_pages) {
        setTotalPages(res.data.total_pages);
      } else {
        setTotalPages(1);
      }

      // Map backend fields to frontend fields for the table
      const mappedUsers = (Array.isArray(data) ? data : []).map(u => ({
        id: u.id,
        username: u.user_name,
        fullName: u.full_name || '',
        mobile: u.mobile_number || '',
        userType: u.user_type_name || 'Patient',
        isActive: u.is_active !== false,
        gender: u.gender || '',
        addedDate: u.added_date || '',
      }));
      setUsers(mappedUsers);
    } catch (err) {
      console.error('Error fetching users', err);
      setTotalPages(1);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setUserTypeFilter('');
    setStatusFilter('');
    setGenderFilter('');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    searchQuery || userTypeFilter || statusFilter !== '' || genderFilter || fromDate || toDate
  );

  const filteredUsers = users;

  const openNewModal = () => {
    setCurrentUser({ id: null, username: '', fullName: '', password: '', mobile: '', userType: 'Consultant', gender: '', isActive: true });
    setIsEditing(false);
    setShowModal(true);
  };

  const handleEdit = (user) => {
    setCurrentUser({
      ...user,
      password: '',
      fullName: user.fullName || '',
      gender: user.gender || '',
      isActive: user.isActive !== false,
    });
    setIsEditing(true);
    setShowModal(true);
  };

  const handleToggleActive = async (user) => {
    const nextStatus = !user.isActive;
    try {
      await axiosInstance.patch(`${ENDPOINTS.USERS}${user.id}/`, { is_active: nextStatus });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, isActive: nextStatus } : u)));
    } catch (err) {
      console.error('Error toggling user status', err);
      alert('Failed to update user status.');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this user?")) {
      try {
        await axiosInstance.delete(`${ENDPOINTS.USERS}${id}/`);
        fetchUsers();
      } catch (err) {
        console.error('Error deleting user', err);
        alert('Failed to delete user.');
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentUser.username) {
      alert("Please enter a username.");
      return;
    }
    
    try {
      const payload = {
        ...currentUser,
        is_active: currentUser.isActive !== false,
        gender: currentUser.gender || null,
      };
      if (isEditing && !payload.password) {
        delete payload.password;
      }
      if (isEditing) {
        await axiosInstance.put(`${ENDPOINTS.USERS}${currentUser.id}/`, payload);
        alert('User updated successfully');
      } else {
        await axiosInstance.post(ENDPOINTS.USERS, payload);
        alert('User added successfully');
      }
      setShowModal(false);
      fetchUsers();
    } catch (err) {
      console.error('Error saving user', err);
      alert('Failed to save user.');
    }
  };

  return (
    <div>
      {/* Top Row & Filters */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className="relative w-full sm:w-72">
            <input 
              type="text" 
              placeholder="Search name, username, mobile, email..." 
              value={searchQuery}
              onChange={handleSearch}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-[#00acc1]"
            />
            <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              aria-expanded={isFiltersOpen}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
                isFiltersOpen || (userTypeFilter || statusFilter !== '' || genderFilter || fromDate || toDate)
                  ? 'bg-[#00acc1]/10 border-[#00acc1] text-[#008ba3]'
                  : 'bg-white border-gray-300 text-gray-700 hover:border-[#00acc1] hover:text-[#00acc1]'
              }`}
            >
              <i className="fas fa-filter text-xs"></i>
              <span>Filters</span>
              {[userTypeFilter, statusFilter !== '' ? '1' : '', genderFilter, fromDate, toDate].filter(Boolean).length > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-bold rounded-full bg-[#00acc1] text-white leading-none">
                  {[userTypeFilter, statusFilter !== '' ? '1' : '', genderFilter, fromDate, toDate].filter(Boolean).length}
                </span>
              )}
              <i className={`fas fa-chevron-down text-[10px] transition-transform duration-200 ${isFiltersOpen ? 'rotate-180' : ''}`}></i>
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
              >
                <i className="fas fa-times-circle"></i> Clear Filters
              </button>
            )}
            <button onClick={openNewModal} className="bg-[#00acc1] hover:bg-[#008ba3] text-white px-4 py-2 rounded-lg shadow transition-colors duration-200 flex items-center text-sm font-semibold cursor-pointer">
              <i className="fas fa-plus mr-2"></i> Add User
            </button>
          </div>
        </div>

        {isFiltersOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-gray-100">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">User Type</label>
            <select
              value={userTypeFilter}
              onChange={(e) => { setUserTypeFilter(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
            >
              <option value="">All User Types</option>
              {USER_TYPE_OPTIONS.map((typeName) => (
                <option key={typeName} value={typeName}>{typeName}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Account Status</label>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Gender</label>
            <select
              value={genderFilter}
              onChange={(e) => { setGenderFilter(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#00acc1]"
            >
              <option value="">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Joined From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-[#00acc1]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Joined To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-[#00acc1]"
            />
          </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white shadow-lg rounded-xl overflow-hidden border border-gray-100">
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white">
            <thead className="bg-gray-100 text-gray-600 text-sm uppercase tracking-wider">
              <tr>
                <th className="py-4 px-5 text-start font-bold">Username / Name</th>
                <th className="py-4 px-5 text-start font-bold">Mobile Number</th>
                <th className="py-4 px-5 text-start font-bold">User Type</th>
                <th className="py-4 px-5 text-start font-bold">Status</th>
                <th className="py-4 px-5 text-start font-bold">Joined</th>
                <th className="py-4 px-5 text-start font-bold w-32">Actions</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-gray-500 font-semibold">
                    <i className="fas fa-spinner fa-spin mr-2"></i> Loading...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-gray-500 font-semibold">No users found.</td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-blue-50/50 transition duration-150">
                    <td className="py-4 px-6 text-start">
                      <div className="font-bold text-gray-800">{user.username}</div>
                      {user.fullName && user.fullName !== user.username && (
                        <div className="text-xs text-teal-700 font-medium">{user.fullName}</div>
                      )}
                    </td>
                    <td className="py-4 px-6 text-start">{user.mobile}</td>
                    <td className="py-4 px-6 text-start">{user.userType}</td>
                    <td className="py-4 px-6 text-start">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(user)}
                        title="Click to toggle Active / Inactive"
                        className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                          user.isActive
                            ? 'bg-green-100 text-green-700 hover:bg-green-200'
                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                        }`}
                      >
                        {user.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-4 px-6 text-start text-xs text-gray-500">
                      {user.addedDate ? new Date(user.addedDate).toLocaleDateString('en-IN') : 'N/A'}
                    </td>
                    <td className="py-4 px-6 text-start">
                      <button onClick={() => handleEdit(user)} className="cursor-pointer text-[#00acc1] hover:text-[#008ba3] transition-colors mx-2" title="Edit">
                        <i className="fas fa-edit text-lg"></i>
                      </button>
                      <button onClick={() => handleDelete(user.id)} className="cursor-pointer text-red-500 hover:text-red-700 transition-colors mx-2" title="Delete">
                        <i className="fas fa-trash text-lg"></i>
                      </button>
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

      {/* Modal */}
      <Modal 
        isOpen={showModal} 
        onClose={() => setShowModal(false)}
        title={isEditing ? 'Update User' : 'Add User'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Username</label>
                <input 
                  type="text" 
                  required
                  value={currentUser.username}
                  onChange={(e) => setCurrentUser({...currentUser, username: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                  placeholder="Enter Username (e.g. dr.sharma)"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Full Name / Doctor Name (Optional)</label>
                <input 
                  type="text" 
                  value={currentUser.fullName || ''}
                  onChange={(e) => setCurrentUser({...currentUser, fullName: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                  placeholder="e.g. Dr. Ananya Sharma"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">{isEditing ? 'New Password (Optional)' : 'Password *'}</label>
                <input 
                  type="password" 
                  required={!isEditing}
                  value={currentUser.password}
                  onChange={(e) => setCurrentUser({...currentUser, password: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                  placeholder={isEditing ? 'Leave blank to keep unchanged' : 'Enter Password'}
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Mobile Number</label>
                <input 
                  type="tel" 
                  required
                  value={currentUser.mobile}
                  onChange={(e) => setCurrentUser({...currentUser, mobile: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                  placeholder="Enter Mobile Number"
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">User Type</label>
                <select 
                  value={currentUser.userType}
                  onChange={(e) => setCurrentUser({...currentUser, userType: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                >
                  {USER_TYPE_OPTIONS.map((typeName) => (
                    <option key={typeName} value={typeName}>{typeName}</option>
                  ))}
                </select>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Gender (Optional)</label>
                <select
                  value={currentUser.gender || ''}
                  onChange={(e) => setCurrentUser({...currentUser, gender: e.target.value})}
                  className="w-full border border-gray-300 rounded px-4 py-2 focus:outline-none focus:border-[#00acc1]"
                >
                  <option value="">Not Specified</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="mb-4 flex items-center justify-between bg-gray-50 px-4 py-2.5 rounded border border-gray-200">
                <span className="text-sm font-semibold text-gray-700">Account Active</span>
                <input
                  type="checkbox"
                  checked={currentUser.isActive !== false}
                  onChange={(e) => setCurrentUser({...currentUser, isActive: e.target.checked})}
                  className="w-4 h-4 accent-[#00acc1] cursor-pointer"
                />
              </div>
          </div>
          <div className="px-6 py-5 border-t border-gray-100 flex justify-end gap-4 flex-shrink-0 bg-gray-50">
            <button type="button" onClick={() => setShowModal(false)} className="px-6 py-2 border border-gray-300 text-gray-600 font-semibold hover:bg-gray-100 rounded-lg transition-colors cursor-pointer">
              Close
            </button>
            <button type="submit" className="px-6 py-2 bg-[#00acc1] hover:bg-[#0097a7] text-white font-semibold rounded-lg shadow transition-colors cursor-pointer">
              Save
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminManageUsers;
