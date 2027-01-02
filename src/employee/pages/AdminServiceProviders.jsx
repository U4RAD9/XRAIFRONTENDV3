import React, { useState, useEffect, useCallback } from 'react';
import Modal from '../components/Modal';
import ServiceProviderCard from '../components/ServiceProviderCard';
import ServiceProviderProfile from '../components/ServiceProviderProfile';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';

const API_ORIGIN = String(axiosInstance.defaults.baseURL || '').replace(/\/api\/?$/, '');

const resolveProviderImage = (provider) => {
  const raw = provider?.image_url || provider?.image || '';
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.startsWith('blob:') || raw.startsWith('data:')) {
    return raw;
  }
  return `${API_ORIGIN}${raw.startsWith('/') ? '' : '/'}${raw}`;
};

const normalizeGender = (g) => {
  const val = String(g || '').trim().toLowerCase();
  if (val === 'female') return 'Female';
  if (val === 'other') return 'Other';
  return 'Male';
};

const mapProvider = (item) => ({
  ...item,
  image: resolveProviderImage(item),
});

function AdminServiceProviders() {
  const [viewMode, setViewMode] = useState('grid'); // Show Service Provider Cards by default
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showFormModal, setShowFormModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);

  const [providers, setProviders] = useState([]);
  const [technicians, setTechnicians] = useState([]);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeImage, setRemoveImage] = useState(false);

  const [formData, setFormData] = useState({
    id: null,
    user: '',
    name: '',
    designation: '',
    age: '',
    gender: 'Male',
    experience: '',
    contact: '',
    active: true,
    about: '',
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [spRes, techRes] = await Promise.all([
        axiosInstance.get(ENDPOINTS.SERVICE_PROVIDERS, { params: { page_size: 200 } }),
        axiosInstance.get(ENDPOINTS.USERS, { params: { user_type: 'Technician', page_size: 500 } }),
      ]);
      const spList = Array.isArray(spRes.data) ? spRes.data : (spRes.data?.results || []);
      const techList = Array.isArray(techRes.data) ? techRes.data : (techRes.data?.results || []);
      setProviders(spList.map(mapProvider));
      setTechnicians(techList);
    } catch (err) {
      console.error('Failed to load service providers:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  const filteredProviders = providers.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      String(p.name || '').toLowerCase().includes(q) ||
      String(p.designation || '').toLowerCase().includes(q) ||
      String(p.contact || '').toLowerCase().includes(q)
    );
  });

  const resetModalState = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(false);
  };

  const handleAddClick = () => {
    resetModalState();
    setFormData({
      id: null,
      user: '',
      name: '',
      designation: '',
      age: '',
      gender: 'Male',
      experience: '',
      contact: '',
      active: true,
      about: '',
    });
    setShowFormModal(true);
  };

  const handleEditClick = (provider) => {
    resetModalState();
    setImagePreview(provider.image || '');
    setFormData({
      id: provider.id,
      user: provider.user ? String(provider.user) : '',
      name: provider.name || '',
      designation: provider.designation || '',
      age: provider.age || '',
      gender: normalizeGender(provider.gender),
      experience: provider.experience || '',
      contact: provider.contact || '',
      active: provider.active !== false,
      about: provider.about || '',
    });
    setShowFormModal(true);
  };

  const handleTechnicianSelect = (e) => {
    const techId = e.target.value;
    const chosen = technicians.find((t) => String(t.id) === String(techId));
    if (!chosen) {
      setFormData((prev) => ({ ...prev, user: '' }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      user: String(chosen.id),
      name: chosen.full_name || chosen.user_name || '',
      contact: chosen.mobile_number || '',
      age: chosen.age ? String(chosen.age) : prev.age,
      gender: chosen.gender ? normalizeGender(chosen.gender) : prev.gender,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Please choose an image smaller than 10 MB.');
      return;
    }
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview('');
    setRemoveImage(true);
  };

  const handleDeleteClick = async (id) => {
    if (!window.confirm('Are you sure you want to delete this service provider card?')) return;
    try {
      await axiosInstance.delete(`${ENDPOINTS.SERVICE_PROVIDERS}${id}/`);
      setProviders((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      alert(err?.response?.data?.Message || 'Failed to delete service provider.');
    }
  };

  const handleToggleStatus = async (id, newStatus) => {
    try {
      const res = await axiosInstance.patch(`${ENDPOINTS.SERVICE_PROVIDERS}${id}/`, {
        active: newStatus,
      });
      const updated = mapProvider(res.data);
      setProviders((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (err) {
      alert(err?.response?.data?.Message || 'Failed to update status.');
    }
  };

  const handleViewClick = (provider) => {
    setSelectedProvider(provider);
    setShowProfileModal(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSave = async () => {
    if (!formData.user) {
      alert('Please select a Technician from the list.');
      return;
    }
    if (!formData.name.trim() || !formData.contact.trim()) {
      alert('Name and Contact number are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = new FormData();
      payload.append('user', formData.user);
      payload.append('name', formData.name.trim());
      payload.append('designation', formData.designation.trim());
      payload.append('age', formData.age.trim());
      payload.append('gender', formData.gender);
      payload.append('experience', formData.experience.trim());
      payload.append('contact', formData.contact.trim());
      payload.append('about', formData.about.trim());
      payload.append('active', formData.active ? 'true' : 'false');

      if (imageFile) {
        payload.append('image', imageFile);
      } else if (removeImage && formData.id) {
        payload.append('remove_image', 'true');
      }

      if (formData.id) {
        const res = await axiosInstance.patch(
          `${ENDPOINTS.SERVICE_PROVIDERS}${formData.id}/`,
          payload
        );
        const updated = mapProvider(res.data);
        setProviders((prev) => prev.map((p) => (p.id === formData.id ? updated : p)));
      } else {
        const res = await axiosInstance.post(ENDPOINTS.SERVICE_PROVIDERS, payload);
        const created = mapProvider(res.data);
        setProviders((prev) => [created, ...prev]);
      }

      resetModalState();
      setShowFormModal(false);
    } catch (err) {
      const errData = err?.response?.data;
      const msg =
        errData?.Message ||
        (errData && typeof errData === 'object' ? Object.values(errData).flat().join(' ') : '') ||
        'Failed to save service provider.';
      alert(msg);
    } finally {
      setSaving(false);
    }
  };

  const assignedTechnicianIds = new Set(
    providers.filter((p) => p.id !== formData.id).map((p) => String(p.user))
  );

  return (
    <div className="">
      <div className="max-w-7xl mx-auto">
        {/* Header Actions */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
          <div className="relative w-full md:w-1/3">
            <input
              type="text"
              placeholder="Search providers..."
              value={searchQuery}
              onChange={handleSearch}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-[#11A8A4] text-sm bg-white"
            />
            <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
            <div className="flex bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 text-lg transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-gray-100 text-[#00acc1]' : 'text-gray-400 hover:bg-gray-50'
                }`}
                title="Cards View"
              >
                <i className="fas fa-border-all"></i>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 border-l border-gray-200 text-lg transition-colors cursor-pointer ${
                  viewMode === 'table' ? 'bg-gray-100 text-[#00acc1]' : 'text-gray-400 hover:bg-gray-50'
                }`}
                title="Table View"
              >
                <i className="fas fa-list-ul"></i>
              </button>
            </div>

            <button
              onClick={handleAddClick}
              className="bg-[#00acc1] hover:bg-[#0097a7] text-white px-5 py-2 rounded-lg text-[15px] font-bold transition-colors flex items-center shadow-sm cursor-pointer whitespace-nowrap"
            >
              <i className="fas fa-plus mr-2 text-lg"></i> Add New Technician
            </button>
          </div>
        </div>

        {/* Content Area */}
        {loading ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100">
            <div className="w-8 h-8 border-4 border-[#00acc1] border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            <p className="text-gray-500 text-sm">Loading service providers...</p>
          </div>
        ) : filteredProviders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow-sm border border-gray-100">
            <p className="text-gray-500">
              No service providers found. Click <span className="font-semibold text-[#00acc1]">Add New Technician</span> to create a service provider card.
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          /* Cards Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProviders.map((provider) => (
              <ServiceProviderCard
                key={provider.id}
                provider={provider}
                onView={handleViewClick}
                onEdit={handleEditClick}
                onDelete={handleDeleteClick}
                onToggleStatus={handleToggleStatus}
              />
            ))}
          </div>
        ) : (
          /* Table View */
          <div className="bg-white rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-100">
                  <tr>
                    <th className="py-3 px-4 font-semibold text-center">Image</th>
                    <th className="py-3 px-4 font-semibold">Name</th>
                    <th className="py-3 px-4 font-semibold">Designation</th>
                    <th className="py-3 px-4 font-semibold">Age</th>
                    <th className="py-3 px-4 font-semibold">Gender</th>
                    <th className="py-3 px-4 font-semibold">Experience</th>
                    <th className="py-3 px-4 font-semibold">Contact no.</th>
                    <th className="py-3 px-4 font-semibold text-center">Active</th>
                    <th className="py-3 px-4 font-semibold text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-gray-700">
                  {filteredProviders.map((provider) => (
                    <tr key={provider.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="py-2 px-4 text-center">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 border border-gray-200 inline-block mx-auto">
                          {provider.image ? (
                            <img src={provider.image} alt={provider.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400">
                              <i className="fas fa-user"></i>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-900">{provider.name}</td>
                      <td className="py-3 px-4">{provider.designation}</td>
                      <td className="py-3 px-4">{provider.age}</td>
                      <td className="py-3 px-4">{provider.gender}</td>
                      <td className="py-3 px-4">{provider.experience}</td>
                      <td className="py-3 px-4">{provider.contact}</td>
                      <td className="py-3 px-4 text-center">
                        <label className="inline-flex items-center cursor-pointer">
                          <div className="relative">
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={provider.active}
                              onChange={() => handleToggleStatus(provider.id, !provider.active)}
                            />
                            <div className={`block w-10 h-6 rounded-full transition-colors ${provider.active ? 'bg-[#11A8A4]' : 'bg-gray-300'}`}></div>
                            <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${provider.active ? 'transform translate-x-4' : ''}`}></div>
                          </div>
                        </label>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-center gap-3">
                          <button onClick={() => handleViewClick(provider)} className="cursor-pointer text-[#11A8A4] hover:text-[#008ba3] p-1 transition-colors" title="View Profile">
                            <i className="fas fa-eye text-lg"></i>
                          </button>
                          <button onClick={() => handleEditClick(provider)} className="cursor-pointer text-blue-500 hover:text-blue-700 p-1 transition-colors" title="Edit">
                            <i className="fas fa-edit text-lg"></i>
                          </button>
                          <button onClick={() => handleDeleteClick(provider.id)} className="cursor-pointer text-red-500 hover:text-red-700 p-1 transition-colors" title="Delete">
                            <i className="fas fa-trash-alt text-lg"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Form Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={() => {
          resetModalState();
          setShowFormModal(false);
        }}
        title={formData.id ? 'Edit Technician Profile' : 'Add New Technician'}
        maxWidth="max-w-2xl"
      >
        <div className="p-6 bg-white overflow-y-auto max-h-[70vh]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Select Existing Technician */}
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Select Technician <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.user}
                onChange={handleTechnicianSelect}
                disabled={Boolean(formData.id)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#11A8A4] disabled:bg-gray-100 disabled:text-gray-600"
              >
                <option value="">-- Select Technician from Users --</option>
                {technicians.map((t) => {
                  const alreadyUsed = assignedTechnicianIds.has(String(t.id));
                  return (
                    <option key={t.id} value={t.id} disabled={alreadyUsed}>
                      {t.full_name || t.user_name} ({t.mobile_number || t.user_name})
                      {alreadyUsed ? ' — Already Added' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="Enter full name"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Designation</label>
              <input
                type="text"
                name="designation"
                value={formData.designation}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="e.g. Radiographer"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Age</label>
              <input
                type="text"
                name="age"
                value={formData.age}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="e.g. 27 Years"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Gender</label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#11A8A4]"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Experience</label>
              <input
                type="text"
                name="experience"
                value={formData.experience}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="e.g. 1 Year"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Contact no. <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="contact"
                value={formData.contact}
                onChange={handleFormChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="Enter phone number"
              />
            </div>

            {/* Image Upload */}
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Upload Photo</label>
              <div className="flex items-center gap-4 p-3 border border-dashed border-gray-300 rounded-xl bg-gray-50">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#11A8A4] bg-white flex items-center justify-center shrink-0">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <i className="fas fa-user text-gray-300 text-2xl"></i>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="block w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#00acc1] file:text-white hover:file:bg-[#0097a7] file:cursor-pointer cursor-pointer"
                  />
                  <p className="text-[11px] text-gray-500 mt-1">Allowed: JPG, PNG, WEBP (max 10 MB)</p>
                </div>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">About</label>
              <textarea
                name="about"
                value={formData.about}
                onChange={handleFormChange}
                rows="2"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#11A8A4]"
                placeholder="Write a short bio..."
              ></textarea>
            </div>

            <div className="md:col-span-2 mt-2">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  name="active"
                  checked={formData.active}
                  onChange={handleFormChange}
                  className="w-4 h-4 text-[#11A8A4] rounded focus:ring-[#11A8A4]"
                />
                <span className="ml-2 text-sm text-gray-700 font-semibold">Active Profile</span>
              </label>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50 rounded-b-xl">
          <button
            onClick={() => {
              resetModalState();
              setShowFormModal(false);
            }}
            disabled={saving}
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm font-semibold hover:bg-gray-100 transition-colors shadow-sm cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2 bg-[#233560] rounded-lg text-white text-sm font-semibold hover:bg-[#1a2849] transition-colors shadow-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </Modal>

      {/* Profile View Modal */}
      {showProfileModal && (
        <ServiceProviderProfile
          provider={selectedProvider}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
}

export default AdminServiceProviders;
