import React, { useState, useEffect, useCallback } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';
import Modal from '../components/Modal';
import Pagination from '../../components/Pagination';

const STATUS_BADGES = {
  NEW: 'bg-rose-50 text-rose-700 border-rose-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_LABELS = {
  NEW: 'New',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
};

function formatDateTime(isoStr) {
  if (!isoStr) return 'N/A';
  try {
    const dt = new Date(isoStr);
    return dt.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

function AdminContactInquiries() {
  const [inquiries, setInquiries] = useState([]);
  const [counts, setCounts] = useState({ total: 0, new: 0, in_progress: 0, resolved: 0 });
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);

  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [editStatus, setEditStatus] = useState('NEW');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        status: statusFilter,
      };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      const res = await axiosInstance.get(ENDPOINTS.ADMIN_CONTACT_INQUIRIES, { params });
      setInquiries(res.data?.results || []);
      if (res.data?.counts) setCounts(res.data.counts);
      setTotalPages(res.data?.total_pages || 1);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.Message || 'Failed to load Contact Us inquiries.',
      });
    } finally {
      setLoading(false);
    }
  }, [currentPage, statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchInquiries();
  }, [fetchInquiries]);

  const openModal = (item) => {
    setSelectedInquiry(item);
    setEditStatus(item.status || 'NEW');
    setEditNotes(item.admin_notes || '');
  };

  const handleSaveUpdate = async (e) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    setSaving(true);
    setBanner(null);
    try {
      await axiosInstance.patch(ENDPOINTS.ADMIN_CONTACT_INQUIRY_DETAIL(selectedInquiry.id), {
        status: editStatus,
        admin_notes: editNotes,
      });
      setSelectedInquiry(null);
      setBanner({ type: 'success', text: 'Contact inquiry updated successfully.' });
      fetchInquiries();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.Message || 'Could not update inquiry.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete Contact Us message from ${item.name}?`)) return;
    setBanner(null);
    try {
      await axiosInstance.delete(ENDPOINTS.ADMIN_CONTACT_INQUIRY_DETAIL(item.id));
      setBanner({ type: 'success', text: 'Inquiry deleted.' });
      fetchInquiries();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err?.response?.data?.Message || 'Could not delete inquiry.',
      });
    }
  };

  const filterTabs = [
    { key: 'ALL', label: 'All Messages', count: counts.total },
    { key: 'NEW', label: 'New', count: counts.new },
    { key: 'IN_PROGRESS', label: 'In Progress', count: counts.in_progress },
    { key: 'RESOLVED', label: 'Resolved', count: counts.resolved },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#233560]">Contact Us Inquiries</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            View messages received from the website Contact Us form and track follow-ups.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchInquiries}
          className="px-4 py-2 rounded-lg bg-[#00acc1] hover:bg-[#008ba3] text-white text-xs font-bold shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <i className="fas fa-sync-alt mr-1.5" /> Refresh
        </button>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            banner.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#233560] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, phone, message..."
            className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00acc1]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Received At</th>
                <th className="px-4 py-3 text-left">Sender Details</th>
                <th className="px-4 py-3 text-left">Message</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-left">Admin Notes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    <i className="fas fa-spinner fa-spin mr-2" /> Loading inquiries...
                  </td>
                </tr>
              ) : inquiries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No Contact Us submissions found.
                  </td>
                </tr>
              ) : (
                inquiries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(item.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#233560]">{item.name}</div>
                      <a
                        href={`mailto:${item.email}`}
                        className="text-[#00acc1] hover:underline block"
                      >
                        {item.email}
                      </a>
                      {item.phone && (
                        <a
                          href={`tel:${item.phone}`}
                          className="text-slate-600 hover:underline block mt-0.5"
                        >
                          <i className="fas fa-phone-alt mr-1 text-[10px]" />
                          {item.phone}
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-md text-slate-700 whitespace-pre-wrap break-words">
                      {item.message}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          STATUS_BADGES[item.status] || STATUS_BADGES.NEW
                        }`}
                      >
                        {STATUS_LABELS[item.status] || item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs text-slate-500 break-words">
                      {item.admin_notes || <span className="italic text-slate-300">No notes yet</span>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openModal(item)}
                        className="px-2.5 py-1 rounded-lg bg-[#00acc1] text-white font-semibold hover:bg-[#008ba3] cursor-pointer"
                      >
                        Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {/* Manage Inquiry Modal */}
      <Modal
        isOpen={Boolean(selectedInquiry)}
        onClose={() => setSelectedInquiry(null)}
        title="Manage Contact Us Inquiry"
        maxWidth="max-w-lg"
      >
        {selectedInquiry && (
          <form onSubmit={handleSaveUpdate} className="p-6 space-y-4 overflow-y-auto">
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs border border-slate-100">
              <div className="flex justify-between gap-2">
                <span className="font-bold text-[#233560] text-sm">{selectedInquiry.name}</span>
                <span className="text-slate-400">{formatDateTime(selectedInquiry.created_at)}</span>
              </div>
              <div className="text-slate-600">
                Email: <a href={`mailto:${selectedInquiry.email}`} className="text-[#00acc1] font-semibold hover:underline">{selectedInquiry.email}</a>
              </div>
              {selectedInquiry.phone && (
                <div className="text-slate-600">
                  Phone: <a href={`tel:${selectedInquiry.phone}`} className="text-[#00acc1] font-semibold hover:underline">{selectedInquiry.phone}</a>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 text-slate-700 whitespace-pre-wrap">
                {selectedInquiry.message}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#00acc1]"
              >
                <option value="NEW">New</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Internal Follow-up Notes</label>
              <textarea
                rows={4}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Add callback outcome or internal remarks..."
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#00acc1]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#233560] hover:bg-[#1a284a] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default AdminContactInquiries;
