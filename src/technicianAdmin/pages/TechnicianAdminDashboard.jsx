import React, { useState, useEffect, useCallback } from 'react';
import axiosInstance from '../../api/axiosInstance';
import { ENDPOINTS } from '../../api/endpoints';

const COMMON_SERVICES = [
  'Portable X-Ray',
  '12-Lead ECG',
  'Holter Monitoring',
  'Blood Collection (Phlebotomy)',
  'Ultrasound Assistance',
  'PFT (Pulmonary Function Test)',
  'Vital Signs & Health Checkup',
  'ABG Sample Collection',
  'Travel / Conveyance Allowance',
  'Emergency / Night Visit Charge',
  'Other Procedure / Surcharge',
];

const BILLING_UNITS = [
  'Per Case / Test',
  'Per Patient Visit',
  'Per Procedure',
  'Per KM (Distance)',
  'Fixed Monthly',
];

// Helper to safely parse rates array from string/JSON/array
const parseRates = (ratesData, fallbackSkills = []) => {
  if (!ratesData) {
    if (fallbackSkills && fallbackSkills.length > 0) {
      return fallbackSkills.map((skill, index) => ({
        id: `auto-${index}-${Date.now()}`,
        service: skill,
        rate: '',
        unit: 'Per Case / Test',
        notes: 'Standard',
      }));
    }
    return [
      { id: `rate-1-${Date.now()}`, service: 'Portable X-Ray', rate: '350', unit: 'Per Case / Test', notes: 'Within city' },
      { id: `rate-2-${Date.now()}`, service: '12-Lead ECG', rate: '200', unit: 'Per Case / Test', notes: 'Standard' },
    ];
  }

  if (Array.isArray(ratesData)) return ratesData;

  try {
    const parsed = JSON.parse(ratesData);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {
    // If it was stored as legacy plain text:
    return [
      {
        id: `legacy-${Date.now()}`,
        service: 'Diagnostic Services',
        rate: String(ratesData),
        unit: 'Per Case / Test',
        notes: '',
      },
    ];
  }

  return [];
};

export default function TechnicianAdminDashboard() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState({
    total_applications: 0,
    pending_review: 0,
    approved_working: 0,
    rejected: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals state
  const [selectedApp, setSelectedApp] = useState(null); // Full view modal
  const [approveModalApp, setApproveModalApp] = useState(null); // Approve & send email modal
  const [rejectModalApp, setRejectModalApp] = useState(null); // Reject modal
  const [rateModalApp, setRateModalApp] = useState(null); // Dedicated Rate Table Editor modal
  const [zoomedImage, setZoomedImage] = useState(null); // Image preview modal

  // Tabular Rates State for the modal
  const [rateRows, setRateRows] = useState([]);
  const [customEmailMessage, setCustomEmailMessage] = useState('');
  const [adminNotesInput, setAdminNotesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // CSV Export State
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Notification / toast feedback
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 6000);
  };

  const getMediaUrl = (path) => {
    if (!path) return null;
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const baseUrl = axiosInstance.defaults.baseURL
      ? axiosInstance.defaults.baseURL.replace(/\/api\/?$/, '')
      : 'http://localhost:8000';
    return `${baseUrl}${cleanPath}`;
  };

  // CSV Generation Helper with RFC 4180 escaping and UTF-8 BOM
  const generateAndDownloadCSV = (records, filenamePrefix = 'technician_applications') => {
    if (!records || records.length === 0) {
      showFeedback('info', 'No technician records to export.');
      return;
    }

    const headers = [
      'Application ID',
      'Full Name',
      'Mobile Number',
      'Email',
      'Status',
      'Gender',
      'Date of Birth',
      'Current Work Location',
      'Address',
      'City',
      'State',
      'Pincode',
      'Skills / Modalities',
      'Educational Qualification',
      'Years of Experience',
      'Experience Details',
      'Bank Name',
      'Account Holder Name',
      'Account Number',
      'IFSC Code',
      'Branch Name',
      'Agreed Rates',
      'Admin Notes',
      'Confirmation Email Sent',
      'Email Sent At',
      'Submission Date',
      'Photo URL',
      'Live Selfie URL',
    ];

    const escapeCell = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = records.map((app) => {
      // Parse skills
      let skillsStr = '';
      if (Array.isArray(app.skills)) {
        skillsStr = app.skills.join(', ');
      } else if (typeof app.skills === 'string') {
        try {
          const parsed = JSON.parse(app.skills);
          skillsStr = Array.isArray(parsed) ? parsed.join(', ') : app.skills;
        } catch {
          skillsStr = app.skills;
        }
      }

      // Parse agreed rates tabular
      const rates = parseRates(app.agreed_rates, Array.isArray(app.skills) ? app.skills : []);
      const ratesStr = (rates || [])
        .filter((r) => r.service || r.rate)
        .map((r) => `${r.service}: Rs. ${r.rate || 0} (${r.unit || 'Per Case'})${r.notes ? ` [${r.notes}]` : ''}`)
        .join(' ; ');

      const statusText =
        app.status === 'APPROVED'
          ? 'Approved & Working'
          : app.status === 'REJECTED'
          ? 'Rejected'
          : 'Pending Review';

      return [
        app.id ? `TECH-${String(app.id).padStart(4, '0')}` : 'N/A',
        app.full_name || '',
        app.mobile_number || '',
        app.email || '',
        statusText,
        app.gender || '',
        app.dob || '',
        app.work_location || '',
        app.address || '',
        app.city || '',
        app.state || '',
        app.pincode || '',
        skillsStr,
        app.education_qualification || '',
        app.years_of_experience || '',
        app.experience_details || '',
        app.bank_name || '',
        app.account_holder_name || '',
        app.account_number || '',
        app.ifsc_code || '',
        app.branch_name || '',
        ratesStr || 'Not Set',
        app.admin_notes || '',
        app.email_sent ? 'Yes' : 'No',
        app.email_sent_at ? new Date(app.email_sent_at).toLocaleString('en-IN') : '',
        app.created_at ? new Date(app.created_at).toLocaleString('en-IN') : '',
        app.photo ? getMediaUrl(app.photo) : '',
        app.live_photo ? getMediaUrl(app.live_photo) : '',
      ];
    });

    const csvBody = [
      headers.map(escapeCell).join(','),
      ...rows.map((row) => row.map(escapeCell).join(',')),
    ].join('\r\n');

    // Add UTF-8 BOM so Excel opens unicode characters cleanly
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `${filenamePrefix}_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showFeedback('success', `Exported ${records.length} application${records.length > 1 ? 's' : ''} to CSV successfully!`);
  };

  const handleExport = async (mode = 'current') => {
    try {
      setExporting(true);
      let dataToExport = applications;
      let filename = `technician_applications_${statusFilter.toLowerCase()}`;

      if (mode === 'current') {
        dataToExport = applications;
        filename = `technician_applications_${statusFilter.toLowerCase()}`;
      } else if (mode === 'all') {
        if (statusFilter === 'ALL' && !searchQuery.trim() && applications.length === stats.total_applications) {
          dataToExport = applications;
        } else {
          const res = await axiosInstance.get(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN);
          if (res.data && res.data.Success) {
            dataToExport = res.data.applications || [];
          }
        }
        filename = 'technician_applications_all';
      } else if (mode === 'APPROVED' || mode === 'PENDING' || mode === 'REJECTED') {
        const res = await axiosInstance.get(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
          params: { status: mode },
        });
        if (res.data && res.data.Success) {
          dataToExport = res.data.applications || [];
        }
        filename = `technician_applications_${mode.toLowerCase()}`;
      } else if (mode === 'single' && selectedApp) {
        dataToExport = [selectedApp];
        filename = `technician_${(selectedApp.full_name || 'applicant').toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      }

      if (!dataToExport || dataToExport.length === 0) {
        showFeedback('info', 'No matching technician records found to export.');
        return;
      }

      generateAndDownloadCSV(dataToExport, filename);
    } catch (err) {
      console.error('Error generating CSV export:', err);
      showFeedback('error', 'Failed to generate CSV export.');
    } finally {
      setExporting(false);
    }
  };

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
        params: {
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          search: searchQuery.trim() || undefined,
        },
      });

      if (res.data && res.data.Success) {
        setApplications(res.data.applications || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Error fetching technician applications:', err);
      showFeedback('error', 'Failed to load technician applications.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  // Tabular Rates Handlers
  const handleAddRateRow = () => {
    setRateRows((prev) => [
      ...prev,
      {
        id: `rate-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        service: 'Portable X-Ray',
        rate: '',
        unit: 'Per Case / Test',
        notes: '',
      },
    ]);
  };

  const handleUpdateRateRow = (id, field, value) => {
    setRateRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveRateRow = (id) => {
    setRateRows((prev) => prev.filter((row) => row.id !== id));
  };

  // Open Dedicated Tabular Rate Editor Modal
  const openRateModal = (app) => {
    setRateModalApp(app);
    const existing = parseRates(app.agreed_rates, Array.isArray(app.skills) ? app.skills : []);
    setRateRows(existing);
  };

  // Save Tabular Rates from Rate Modal
  const handleSaveTabularRates = async () => {
    if (!rateModalApp) return;
    setSubmitting(true);
    try {
      const res = await axiosInstance.patch(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
        id: rateModalApp.id,
        agreed_rates: rateRows,
      });

      if (res.data && res.data.Success) {
        showFeedback('success', `Rates saved in tabular format for ${rateModalApp.full_name}!`);
        setRateModalApp(null);
        fetchApplications();
      } else {
        showFeedback('error', res.data?.Message || 'Failed to save rates.');
      }
    } catch (err) {
      console.error('Error saving rates:', err);
      showFeedback('error', 'Failed to save rates.');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Approve Modal (pre-loaded with Tabular Rates)
  const openApproveModal = (app) => {
    setApproveModalApp(app);
    const existing = parseRates(app.agreed_rates, Array.isArray(app.skills) ? app.skills : []);
    setRateRows(existing);
    setCustomEmailMessage('');
    setAdminNotesInput(app.admin_notes || '');
  };

  // Handle Confirm Approval & Send Email
  const handleConfirmApproval = async (sendEmail = true) => {
    if (!approveModalApp) return;
    setSubmitting(true);
    try {
      const res = await axiosInstance.patch(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
        id: approveModalApp.id,
        status: 'APPROVED',
        agreed_rates: rateRows,
        admin_notes: adminNotesInput,
        send_email: sendEmail,
        custom_message: customEmailMessage,
      });

      if (res.data && res.data.Success) {
        showFeedback('success', res.data.Message);
        setApproveModalApp(null);
        fetchApplications();
      } else {
        showFeedback('error', res.data?.Message || 'Failed to approve application.');
      }
    } catch (err) {
      console.error('Error approving application:', err);
      showFeedback('error', 'Error approving technician application.');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Reject Modal
  const openRejectModal = (app) => {
    setRejectModalApp(app);
    setAdminNotesInput(app.admin_notes || '');
  };

  // Handle Confirm Rejection
  const handleConfirmRejection = async () => {
    if (!rejectModalApp) return;
    setSubmitting(true);
    try {
      const res = await axiosInstance.patch(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
        id: rejectModalApp.id,
        status: 'REJECTED',
        admin_notes: adminNotesInput,
      });

      if (res.data && res.data.Success) {
        showFeedback('info', res.data.Message);
        setRejectModalApp(null);
        fetchApplications();
      } else {
        showFeedback('error', res.data?.Message || 'Failed to reject application.');
      }
    } catch (err) {
      console.error('Error rejecting application:', err);
      showFeedback('error', 'Error rejecting technician application.');
    } finally {
      setSubmitting(false);
    }
  };

  // Resend Email with current rates
  const handleResendEmail = async (app) => {
    if (!app.email) {
      alert('This technician does not have an email address provided.');
      return;
    }
    const confirmSend = window.confirm(
      `Send confirmation email with agreed rates table to ${app.email}?`
    );
    if (!confirmSend) return;

    setLoading(true);
    try {
      const res = await axiosInstance.patch(ENDPOINTS.TECHNICIAN_ONBOARDING_ADMIN, {
        id: app.id,
        send_email: true,
      });
      if (res.data && res.data.Success) {
        showFeedback('success', res.data.Message);
        fetchApplications();
      } else {
        showFeedback('error', res.data?.Message || 'Could not send email.');
      }
    } catch (err) {
      console.error('Error sending email:', err);
      showFeedback('error', 'Failed to send confirmation email.');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status, emailSent) => {
    switch (status) {
      case 'APPROVED':
        return (
          <div className="flex flex-col gap-1 items-start">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Approved & Working
            </span>
            {emailSent ? (
              <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                <i className="fas fa-check-double text-[9px]"></i> Email Sent
              </span>
            ) : (
              <span className="text-[10px] text-gray-400 flex items-center gap-1">
                <i className="far fa-envelope text-[9px]"></i> Email Pending
              </span>
            )}
          </div>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
            Pending Review
          </span>
        );
    }
  };

  // Helper to render preview of rates in table row
  const renderRatesPreview = (ratesData, app) => {
    const rows = parseRates(ratesData);
    if (!rows || rows.length === 0) {
      return (
        <button
          type="button"
          onClick={() => openRateModal(app)}
          className="text-xs font-bold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 px-2.5 py-1.5 bg-cyan-50 hover:bg-cyan-100 rounded-lg border border-cyan-200 cursor-pointer"
        >
          <i className="fas fa-plus-circle text-xs"></i>
          <span>Set Rates (Tabular)</span>
        </button>
      );
    }

    return (
      <div className="space-y-1">
        <div className="flex flex-wrap gap-1 max-w-[240px]">
          {rows.slice(0, 2).map((r, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded font-semibold text-[10px]"
            >
              <span>{r.service}:</span>
              <strong className="text-emerald-700">₹{r.rate || '0'}</strong>
            </span>
          ))}
          {rows.length > 2 && (
            <span className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded font-bold text-[10px]">
              +{rows.length - 2} more
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => openRateModal(app)}
          className="text-[11px] font-bold text-cyan-700 hover:underline flex items-center gap-1 mt-0.5 cursor-pointer"
        >
          <i className="fas fa-edit text-[9px]"></i> Edit Rates Table ({rows.length})
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-xl shadow-md border flex items-center justify-between text-sm font-semibold transition-all ${feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : feedback.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-cyan-50 text-cyan-800 border-cyan-200'
            }`}
        >
          <div className="flex items-center gap-2.5">
            <i
              className={`fas ${feedback.type === 'success'
                  ? 'fa-check-circle text-emerald-600'
                  : feedback.type === 'error'
                    ? 'fa-exclamation-triangle text-rose-600'
                    : 'fa-info-circle text-cyan-600'
                } text-lg`}
            ></i>
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-gray-400 hover:text-gray-700 text-lg leading-none cursor-pointer">
            &times;
          </button>
        </div>
      )}

      {/* Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-3xl border border-gray-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-cyan-700 font-bold text-xs uppercase tracking-wider mb-1">
            <i className="fas fa-user-doctor"></i> Technician Admin Console
          </div>
          <h2 className="text-2xl font-black text-gray-900 tracking-tight">Technician Onboarding Management</h2>
          <p className="text-xs text-gray-500 mt-1">
            Dedicated portal to review applicants, manage agreed rates row-by-row in a clean table, and send confirmation emails.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Download CSV Dropdown Button */}
          <div className="relative">
            <div className="inline-flex rounded-xl shadow-xs overflow-hidden border border-emerald-600">
              <button
                type="button"
                onClick={() => handleExport('current')}
                disabled={loading || exporting || applications.length === 0}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors flex items-center gap-2 cursor-pointer"
                title="Download current view as CSV spreadsheet"
              >
                <i className={`fas ${exporting ? 'fa-spinner fa-spin' : 'fa-file-csv'} text-sm text-emerald-200`}></i>
                <span>Download CSV</span>
                <span className="px-1.5 py-0.5 bg-emerald-800/70 text-[10px] rounded font-mono">
                  {applications.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
                disabled={loading || exporting}
                className="px-2.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs border-l border-emerald-500/50 cursor-pointer"
                title="Export options"
              >
                <i className={`fas fa-chevron-down text-[10px] transition-transform ${exportDropdownOpen ? 'rotate-180' : ''}`}></i>
              </button>
            </div>

            {/* Dropdown Menu */}
            {exportDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setExportDropdownOpen(false)}
                ></div>
                <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-30 text-xs">
                  <div className="px-3.5 py-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    Export Options (CSV)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExportDropdownOpen(false);
                      handleExport('current');
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 font-semibold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-filter text-emerald-600 text-xs w-4"></i>
                      <span>Current Filtered View</span>
                    </span>
                    <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono font-bold">
                      {applications.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportDropdownOpen(false);
                      handleExport('all');
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 font-semibold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-database text-blue-600 text-xs w-4"></i>
                      <span>All Applications</span>
                    </span>
                    <span className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono font-bold">
                      {stats.total_applications}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportDropdownOpen(false);
                      handleExport('APPROVED');
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 font-semibold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-check-circle text-emerald-600 text-xs w-4"></i>
                      <span>Approved & Working</span>
                    </span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-mono font-bold">
                      {stats.approved_working}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportDropdownOpen(false);
                      handleExport('PENDING');
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-emerald-50 text-gray-700 hover:text-emerald-700 font-semibold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-clock text-amber-500 text-xs w-4"></i>
                      <span>Pending Review</span>
                    </span>
                    <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-mono font-bold">
                      {stats.pending_review}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportDropdownOpen(false);
                      handleExport('REJECTED');
                    }}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-rose-50 text-gray-700 hover:text-rose-700 font-semibold flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-times-circle text-rose-500 text-xs w-4"></i>
                      <span>Rejected</span>
                    </span>
                    <span className="text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded font-mono font-bold">
                      {stats.rejected}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            onClick={fetchApplications}
            disabled={loading}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <i className={`fas fa-sync-alt ${loading ? 'fa-spin text-cyan-600' : ''}`}></i>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Applied */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${statusFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md'
              : 'bg-white text-gray-800 border-gray-200/80 hover:border-slate-400 shadow-2xs'
            }`}
        >
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold uppercase tracking-wider opacity-75">Total Applied</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${statusFilter === 'ALL' ? 'bg-white/20' : 'bg-slate-100 text-slate-700'}`}>
              <i className="fas fa-users"></i>
            </div>
          </div>
          <div className="text-3xl font-black">{stats.total_applications}</div>
          <p className="text-[11px] opacity-70 mt-1">All onboarding records</p>
        </div>

        {/* Pending Review */}
        <div
          onClick={() => setStatusFilter('PENDING')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${statusFilter === 'PENDING'
              ? 'bg-amber-500 text-white border-amber-500 shadow-md'
              : 'bg-white text-gray-800 border-amber-200/80 hover:border-amber-400 shadow-2xs'
            }`}
        >
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold uppercase tracking-wider opacity-85">Pending Review</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${statusFilter === 'PENDING' ? 'bg-white/20' : 'bg-amber-50 text-amber-600'}`}>
              <i className="fas fa-clock"></i>
            </div>
          </div>
          <div className="text-3xl font-black">{stats.pending_review}</div>
          <p className="text-[11px] opacity-75 mt-1">Awaiting tabular rate setting</p>
        </div>

        {/* Approved & Working */}
        <div
          onClick={() => setStatusFilter('APPROVED')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${statusFilter === 'APPROVED'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
              : 'bg-white text-gray-800 border-emerald-200/80 hover:border-emerald-400 shadow-2xs'
            }`}
        >
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold uppercase tracking-wider opacity-85">Approved & Working</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${statusFilter === 'APPROVED' ? 'bg-white/20' : 'bg-emerald-50 text-emerald-600'}`}>
              <i className="fas fa-check-circle"></i>
            </div>
          </div>
          <div className="text-3xl font-black">{stats.approved_working}</div>
          <p className="text-[11px] opacity-75 mt-1">Active field diagnostic network</p>
        </div>

        {/* Rejected */}
        <div
          onClick={() => setStatusFilter('REJECTED')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer ${statusFilter === 'REJECTED'
              ? 'bg-rose-600 text-white border-rose-600 shadow-md'
              : 'bg-white text-gray-800 border-rose-200/80 hover:border-rose-400 shadow-2xs'
            }`}
        >
          <div className="flex justify-between items-start mb-2">
            <span className="text-xs font-bold uppercase tracking-wider opacity-85">Rejected</span>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${statusFilter === 'REJECTED' ? 'bg-white/20' : 'bg-rose-50 text-rose-600'}`}>
              <i className="fas fa-times-circle"></i>
            </div>
          </div>
          <div className="text-3xl font-black">{stats.rejected}</div>
          <p className="text-[11px] opacity-75 mt-1">Declined applications</p>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: 'All Applications', count: stats.total_applications },
            { id: 'PENDING', label: 'Pending Review', count: stats.pending_review },
            { id: 'APPROVED', label: 'Approved & Working', count: stats.approved_working },
            { id: 'REJECTED', label: 'Rejected', count: stats.rejected },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${statusFilter === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${statusFilter === tab.id ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Quick Export */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-[260px] flex-1 sm:flex-initial">
            <i className="fas fa-search absolute left-3.5 top-3 text-gray-400 text-xs"></i>
            <input
              type="text"
              placeholder="Search by name, phone, city, skills..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-[#00acc1] focus:border-transparent"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 text-xs">
                &times;
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleExport('current')}
            disabled={loading || exporting || applications.length === 0}
            className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-700 border border-emerald-200 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Download visible list as CSV"
          >
            <i className="fas fa-file-csv text-emerald-600"></i>
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400">
            <div className="w-10 h-10 border-3 border-cyan-500 border-t-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-xs font-semibold">Loading applications...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto text-2xl mb-3">
              <i className="fas fa-folder-open"></i>
            </div>
            <h4 className="font-bold text-gray-700 text-sm">No applications found</h4>
            <p className="text-xs text-gray-400 mt-1">Try clearing your search query or switching tabs.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-gray-600 font-extrabold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-4">Applicant</th>
                  <th className="py-3.5 px-4">Current Work Location</th>
                  <th className="py-3.5 px-4">Skills / Modalities</th>
                  <th className="py-3.5 px-4">Qualification & Exp</th>
                  <th className="py-3.5 px-4 min-w-[240px]">
                    <span className="flex items-center gap-1 text-teal-800">
                      <i className="fas fa-table text-teal-600"></i> Agreed Rates (Tabular)
                    </span>
                  </th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {applications.map((app) => {
                  const skillsArray = Array.isArray(app.skills) ? app.skills : [];
                  const photoUrl = getMediaUrl(app.photo);
                  const livePhotoUrl = getMediaUrl(app.live_photo);

                  return (
                    <tr key={app.id} className="hover:bg-cyan-50/20 transition-colors">
                      {/* Applicant */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {/* Avatar */}
                          <div
                            onClick={() => photoUrl && setZoomedImage({ url: photoUrl, title: `${app.full_name} (Profile Photo)` })}
                            className="w-11 h-11 rounded-xl bg-slate-100 border border-gray-200 overflow-hidden shrink-0 cursor-pointer shadow-2xs relative group"
                            title="Click to view profile photo"
                          >
                            {photoUrl ? (
                              <img src={photoUrl} alt={app.full_name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-400 font-bold">
                                {app.full_name?.charAt(0) || 'T'}
                              </div>
                            )}
                            {livePhotoUrl && (
                              <div
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setZoomedImage({ url: livePhotoUrl, title: `${app.full_name} (Live Selfie Photo)` });
                                }}
                                className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#00acc1] text-white flex items-center justify-center text-[8px] border border-white cursor-pointer shadow-xs"
                                title="Live selfie verification available"
                              >
                                <i className="fas fa-camera"></i>
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="font-extrabold text-gray-900 text-sm flex items-center gap-1.5">
                              <span>{app.full_name}</span>
                              <span className="text-[10px] text-gray-400 font-normal">#{app.id}</span>
                            </div>
                            <div className="text-gray-500 text-[11px] flex items-center gap-2 mt-0.5">
                              <span>{app.gender}</span>
                              <span>&bull;</span>
                              <span>{app.dob || 'DOB N/A'}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-[11px]">
                              {app.mobile_number ? (
                                <>
                                  <a
                                    href={`tel:${app.mobile_number}`}
                                    className="text-cyan-700 font-bold hover:underline flex items-center gap-1"
                                  >
                                    <i className="fas fa-phone-alt text-[9px]"></i> {app.mobile_number}
                                  </a>
                                  <a
                                    href={`https://wa.me/91${(app.mobile_number || '').replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-emerald-600 font-bold hover:underline flex items-center gap-0.5"
                                    title="Open WhatsApp"
                                  >
                                    <i className="fab fa-whatsapp text-[11px]"></i>
                                  </a>
                                </>
                              ) : (
                                <span className="text-gray-400 italic">No phone provided</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Work Location */}
                      <td className="py-3.5 px-4 text-gray-700">
                        <div className="font-bold text-gray-900">{app.work_location || 'NCR'}</div>
                        <div className="text-[11px] text-gray-500 line-clamp-1 mt-0.5" title={app.address}>
                          {app.city ? `${app.city}, ` : ''}{app.state || ''}
                        </div>
                      </td>

                      {/* Skills */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {skillsArray.slice(0, 3).map((s, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 bg-cyan-50 text-cyan-800 border border-cyan-200/80 rounded-md font-semibold text-[10px]"
                            >
                              {s}
                            </span>
                          ))}
                          {skillsArray.length > 3 && (
                            <span
                              onClick={() => setSelectedApp(app)}
                              className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded-md font-bold text-[10px] cursor-pointer hover:bg-gray-200"
                            >
                              +{skillsArray.length - 3} more
                            </span>
                          )}
                          {skillsArray.length === 0 && <span className="text-gray-400">None</span>}
                        </div>
                      </td>

                      {/* Qualification & Experience */}
                      <td className="py-3.5 px-4 text-gray-700">
                        <div className="font-bold text-gray-900 line-clamp-1" title={app.education_qualification}>
                          {app.education_qualification}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
                          <i className="fas fa-briefcase text-[10px]"></i>
                          <span>{app.years_of_experience}</span>
                        </div>
                      </td>

                      {/* Agreed Rates Tabular Preview & Edit */}
                      <td className="py-3.5 px-4">
                        {renderRatesPreview(app.agreed_rates, app)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">{getStatusBadge(app.status, app.email_sent)}</td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View Dossier Button */}
                          <button
                            onClick={() => setSelectedApp(app)}
                            title="View Full Application & Verification Photos"
                            className="p-2 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            <i className="fas fa-eye"></i>
                          </button>

                          {/* Quick Rates Modal */}
                          <button
                            onClick={() => openRateModal(app)}
                            title="Open Tabular Rates Editor"
                            className="p-2 text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                          >
                            <i className="fas fa-rupee-sign"></i>
                          </button>

                          {/* Approve Button */}
                          <button
                            onClick={() => openApproveModal(app)}
                            title="Approve & Send Confirmation Email"
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                          >
                            <i className="fas fa-check"></i>
                            <span>Approve</span>
                          </button>

                          {/* Reject Button */}
                          {app.status !== 'REJECTED' && (
                            <button
                              onClick={() => openRejectModal(app)}
                              title="Reject Application"
                              className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                            >
                              <i className="fas fa-times"></i>
                            </button>
                          )}

                          {/* Resend Email Button */}
                          {app.status === 'APPROVED' && app.email && (
                            <button
                              onClick={() => handleResendEmail(app)}
                              title="Resend Confirmation Email with Rates"
                              className="p-2 text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                            >
                              <i className="fas fa-envelope"></i>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 1. DEDICATED TABULAR RATE EDITOR MODAL */}
      {rateModalApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-slate-900 text-white flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  <i className="fas fa-table text-teal-300"></i> Manage Agreed Payout Rates (Tabular)
                </h3>
                <p className="text-xs text-teal-100 mt-0.5">
                  Configure modality rates one-by-one for <strong>{rateModalApp.full_name}</strong>
                </p>
              </div>
              <button onClick={() => setRateModalApp(null)} className="text-white/80 hover:text-white text-2xl leading-none">
                &times;
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Rate Items Table ({rateRows.length} rows)
                </span>
                <button
                  type="button"
                  onClick={handleAddRateRow}
                  className="px-3 py-1.5 bg-[#00acc1] hover:bg-[#008ba3] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <i className="fas fa-plus text-[10px]"></i>
                  <span>Add Rate Row</span>
                </button>
              </div>

              {rateRows.length === 0 ? (
                <div className="py-8 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-gray-500">
                  <p className="text-xs font-medium">No rates configured yet.</p>
                  <button
                    type="button"
                    onClick={handleAddRateRow}
                    className="mt-2 px-3 py-1 bg-teal-600 text-white rounded-lg text-xs font-bold"
                  >
                    + Add First Row
                  </button>
                </div>
              ) : (
                <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100/80 border-b border-gray-200 text-gray-700 font-extrabold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-3">Service / Modality</th>
                        <th className="py-2.5 px-3 w-32">Agreed Rate (₹)</th>
                        <th className="py-2.5 px-3 w-36">Billing Unit</th>
                        <th className="py-2.5 px-3">Remarks / Scope</th>
                        <th className="py-2.5 px-3 w-12 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {rateRows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/50">
                          <td className="p-2 px-3">
                            <input
                              type="text"
                              list="common-services-list"
                              placeholder="e.g. Portable X-Ray"
                              value={row.service}
                              onChange={(e) => handleUpdateRateRow(row.id, 'service', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-semibold focus:bg-white focus:ring-1 focus:ring-[#00acc1]"
                            />
                          </td>
                          <td className="p-2 px-3">
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-gray-400 font-bold text-xs">₹</span>
                              <input
                                type="number"
                                placeholder="350"
                                value={row.rate}
                                onChange={(e) => handleUpdateRateRow(row.id, 'rate', e.target.value)}
                                className="w-full pl-6 pr-2.5 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs font-black text-teal-800 focus:bg-white focus:ring-1 focus:ring-[#00acc1]"
                              />
                            </div>
                          </td>
                          <td className="p-2 px-3">
                            <select
                              value={row.unit}
                              onChange={(e) => handleUpdateRateRow(row.id, 'unit', e.target.value)}
                              className="w-full px-2 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs text-gray-700 focus:bg-white"
                            >
                              {BILLING_UNITS.map((u, idx) => (
                                <option key={idx} value={u}>{u}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2 px-3">
                            <input
                              type="text"
                              placeholder="e.g. Standard / Within 10km"
                              value={row.notes}
                              onChange={(e) => handleUpdateRateRow(row.id, 'notes', e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs text-gray-600 focus:bg-white"
                            />
                          </td>
                          <td className="p-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRateRow(row.id)}
                              title="Delete row"
                              className="text-gray-400 hover:text-rose-600 p-1 cursor-pointer"
                            >
                              <i className="fas fa-trash-alt text-xs"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <datalist id="common-services-list">
                {COMMON_SERVICES.map((s, idx) => (
                  <option key={idx} value={s} />
                ))}
              </datalist>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRateModalApp(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSaveTabularRates}
                className="px-6 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {submitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-save"></i>}
                <span>Save Rates</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. APPROVE & SEND EMAIL MODAL (WITH TABULAR RATES TABLE) */}
      {approveModalApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-gray-100 flex flex-col max-h-[92vh]">
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-700 to-teal-800 text-white flex justify-between items-center">
              <div>
                <h3 className="font-extrabold text-base flex items-center gap-2">
                  <i className="fas fa-check-circle text-emerald-300"></i> Approve Technician & Send Confirmation Email
                </h3>
                <p className="text-xs text-emerald-100 mt-0.5">
                  Confirm agreed rates table and notify <strong>{approveModalApp.full_name}</strong>
                </p>
              </div>
              <button onClick={() => setApproveModalApp(null)} className="text-white/80 hover:text-white text-2xl leading-none">
                &times;
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Technician Snapshot */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
                <div>
                  <div className="font-extrabold text-sm text-gray-900">{approveModalApp.full_name}</div>
                  <div className="text-gray-500 mt-0.5 flex items-center gap-3">
                    <span><i className="fas fa-phone mr-1 text-cyan-600"></i>{approveModalApp.mobile_number}</span>
                    <span><i className="fas fa-envelope mr-1 text-cyan-600"></i>{approveModalApp.email || 'No email provided'}</span>
                  </div>
                  <div className="text-gray-500 mt-1">
                    <span className="font-semibold text-gray-700">Operating Area:</span> {approveModalApp.work_location}
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 bg-cyan-100 text-cyan-800 rounded-lg font-bold text-[11px]">
                    {approveModalApp.education_qualification}
                  </span>
                </div>
              </div>

              {/* Tabular Rates Editor in Approval Modal */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fas fa-table text-teal-600"></i>
                    <span>Agreed Payout Rates Table <span className="text-red-500">*</span></span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddRateRow}
                    className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <i className="fas fa-plus text-[9px]"></i>
                    <span>Add Row</span>
                  </button>
                </div>

                <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-gray-200 text-gray-700 font-extrabold uppercase tracking-wider text-[10px]">
                        <th className="py-2 px-3">Service / Modality</th>
                        <th className="py-2 px-3 w-32">Rate (₹)</th>
                        <th className="py-2 px-3 w-36">Billing Unit</th>
                        <th className="py-2 px-3">Remarks</th>
                        <th className="py-2 px-3 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {rateRows.map((row) => (
                        <tr key={row.id}>
                          <td className="p-1.5 px-3">
                            <input
                              type="text"
                              value={row.service}
                              onChange={(e) => handleUpdateRateRow(row.id, 'service', e.target.value)}
                              className="w-full px-2 py-1 bg-gray-50 border border-gray-300 rounded-lg text-xs font-semibold focus:bg-white"
                            />
                          </td>
                          <td className="p-1.5 px-3">
                            <div className="relative">
                              <span className="absolute left-2 top-1 text-gray-400 font-bold text-xs">₹</span>
                              <input
                                type="number"
                                value={row.rate}
                                onChange={(e) => handleUpdateRateRow(row.id, 'rate', e.target.value)}
                                className="w-full pl-5 pr-2 py-1 bg-gray-50 border border-gray-300 rounded-lg text-xs font-black text-teal-800 focus:bg-white"
                              />
                            </div>
                          </td>
                          <td className="p-1.5 px-3">
                            <select
                              value={row.unit}
                              onChange={(e) => handleUpdateRateRow(row.id, 'unit', e.target.value)}
                              className="w-full px-2 py-1 bg-gray-50 border border-gray-300 rounded-lg text-xs text-gray-700 focus:bg-white"
                            >
                              {BILLING_UNITS.map((u, idx) => (
                                <option key={idx} value={u}>{u}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5 px-3">
                            <input
                              type="text"
                              value={row.notes}
                              onChange={(e) => handleUpdateRateRow(row.id, 'notes', e.target.value)}
                              className="w-full px-2 py-1 bg-gray-50 border border-gray-300 rounded-lg text-xs text-gray-600 focus:bg-white"
                            />
                          </td>
                          <td className="p-1.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRateRow(row.id)}
                              className="text-gray-400 hover:text-rose-600 p-1"
                            >
                              <i className="fas fa-times text-xs"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-teal-700 font-semibold mt-1.5 flex items-center gap-1">
                  <i className="fas fa-check-circle"></i> This structured rate table will be embedded cleanly inside the technician's welcome email.
                </p>
              </div>

              {/* Optional Custom Note */}
              <div>
                <label className="block text-xs font-bold text-gray-800 uppercase tracking-wider mb-1">
                  Optional Custom Message to Technician
                </label>
                <input
                  type="text"
                  placeholder="e.g. Please bring original ID and DMRIT certificate for kit pickup."
                  value={customEmailMessage}
                  onChange={(e) => setCustomEmailMessage(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:ring-2 focus:ring-[#00acc1]"
                />
              </div>

              {/* Internal Notes */}
              <div>
                <label className="block text-xs font-bold text-gray-800 uppercase tracking-wider mb-1">
                  Internal Operations Notes (Admin only)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Kit serial #104 assigned / Sector 50 coverage"
                  value={adminNotesInput}
                  onChange={(e) => setAdminNotesInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:ring-2 focus:ring-[#00acc1]"
                />
              </div>

              {!approveModalApp.email && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium flex items-center gap-2">
                  <i className="fas fa-exclamation-triangle text-amber-600"></i>
                  <span>Candidate did not provide an email address. Status will be marked as Approved, but email cannot be sent.</span>
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setApproveModalApp(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleConfirmApproval(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 text-white font-bold text-xs hover:bg-slate-700 cursor-pointer"
              >
                Approve Only (No Email)
              </button>

              <button
                type="button"
                disabled={submitting || !approveModalApp.email}
                onClick={() => handleConfirmApproval(true)}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-extrabold text-xs hover:from-emerald-700 hover:to-teal-800 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <i className="fas fa-paper-plane"></i>
                    <span>Approve & Send Confirmation Email</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. REJECT MODAL */}
      {rejectModalApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-100 flex flex-col">
            <div className="px-6 py-4 bg-rose-600 text-white flex justify-between items-center">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <i className="fas fa-times-circle"></i> Reject Application
              </h3>
              <button onClick={() => setRejectModalApp(null)} className="text-white text-2xl leading-none">
                &times;
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-600 leading-relaxed">
                Are you sure you want to reject the application for <strong>{rejectModalApp.full_name}</strong>?
              </p>
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  Reason for Rejection / Internal Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Incomplete credentials or non-matching location."
                  value={adminNotesInput}
                  onChange={(e) => setAdminNotesInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 text-xs focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalApp(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmRejection}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {submitting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-times"></i>}
                <span>Confirm Rejection</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. FULL CANDIDATE PROFILE (DOSSIER) MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-gray-100 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-6 py-5 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#00acc1] text-white flex items-center justify-center font-bold text-lg">
                  {selectedApp.full_name?.charAt(0) || 'T'}
                </div>
                <div>
                  <h3 className="font-extrabold text-base flex items-center gap-2">
                    <span>{selectedApp.full_name}</span>
                    <span className="text-xs text-gray-400">#XRAI-TECH-{String(selectedApp.id).padStart(4, '0')}</span>
                  </h3>
                  <p className="text-xs text-cyan-200">
                    Applied on: {new Date(selectedApp.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedApp(null)} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer">
                &times;
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Photo Comparison */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <i className="fas fa-id-card text-cyan-600"></i> Photo & Live Verification Comparison
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Profile Photo */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center text-center">
                    <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-2">
                      1. Uploaded Profile Photo
                    </span>
                    {selectedApp.photo ? (
                      <div
                        onClick={() => setZoomedImage({ url: getMediaUrl(selectedApp.photo), title: `${selectedApp.full_name} - Profile Photo` })}
                        className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-white shadow-md cursor-pointer group relative"
                        title="Click to view full photo"
                      >
                        <img src={getMediaUrl(selectedApp.photo)} alt="Profile" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                          <i className="fas fa-search-plus mr-1"></i> Zoom
                        </div>
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-2xl bg-gray-200 flex items-center justify-center text-gray-400 text-xs">
                        No photo
                      </div>
                    )}
                  </div>

                  {/* Live Selfie */}
                  <div className="p-4 bg-cyan-50/50 border border-cyan-200 rounded-2xl flex flex-col items-center text-center">
                    <span className="text-[11px] font-bold text-cyan-800 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <i className="fas fa-camera text-[#00acc1]"></i> 2. Live Webcam / Selfie Verification
                    </span>
                    {selectedApp.live_photo ? (
                      <div
                        onClick={() => setZoomedImage({ url: getMediaUrl(selectedApp.live_photo), title: `${selectedApp.full_name} - Live Selfie` })}
                        className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-[#00acc1] shadow-md cursor-pointer group relative"
                        title="Click to view full selfie"
                      >
                        <img src={getMediaUrl(selectedApp.live_photo)} alt="Live Selfie" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                          <i className="fas fa-search-plus mr-1"></i> Zoom
                        </div>
                      </div>
                    ) : (
                      <div className="w-32 h-32 rounded-2xl bg-cyan-100/50 flex items-center justify-center text-cyan-500 text-xs font-semibold">
                        No live photo
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal & Residential */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
                  Personal & Contact Details
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Mobile Phone</span>
                    <span className="font-bold text-gray-900">{selectedApp.mobile_number}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Email</span>
                    <span className="font-bold text-gray-900">{selectedApp.email || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Gender & DOB</span>
                    <span className="font-bold text-gray-900">{selectedApp.gender} ({selectedApp.dob || 'N/A'})</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Residential Address</span>
                    <span className="font-medium text-gray-800">{selectedApp.address}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">City & Pincode</span>
                    <span className="font-bold text-gray-800">{selectedApp.city}, {selectedApp.state} {selectedApp.pincode}</span>
                  </div>
                </div>
              </div>

              {/* Clinical Skills */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
                  Skills, Education & Experience
                </h4>
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold mb-1.5">Work Skills</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(Array.isArray(selectedApp.skills) ? selectedApp.skills : []).map((s, i) => (
                        <span key={i} className="px-3 py-1 bg-white text-cyan-900 border border-cyan-200 rounded-lg font-bold text-xs shadow-2xs">
                          <i className="fas fa-check-circle text-[#00acc1] mr-1 text-[10px]"></i>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60">
                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">Qualification</span>
                      <span className="font-bold text-gray-900">{selectedApp.education_qualification}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[10px] uppercase font-bold">Experience</span>
                      <span className="font-bold text-emerald-700">{selectedApp.years_of_experience}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bank Information */}
              <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4">
                <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <i className="fas fa-university"></i> Bank Account Information
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-emerald-700/70 block text-[10px] uppercase font-bold">Account Holder</span>
                    <span className="font-bold text-gray-900">{selectedApp.account_holder_name || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700/70 block text-[10px] uppercase font-bold">Bank Name</span>
                    <span className="font-bold text-gray-900">{selectedApp.bank_name || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700/70 block text-[10px] uppercase font-bold">Account Number</span>
                    <span className="font-mono font-bold text-gray-900">{selectedApp.account_number || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700/70 block text-[10px] uppercase font-bold">IFSC Code</span>
                    <span className="font-mono font-bold text-gray-900">{selectedApp.ifsc_code || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700/70 block text-[10px] uppercase font-bold">Branch</span>
                    <span className="font-medium text-gray-800">{selectedApp.branch_name || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Tabular Rates in Dossier */}
              <div className="bg-teal-50/50 border border-teal-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold text-teal-900 uppercase tracking-wider flex items-center gap-1.5">
                    <i className="fas fa-table text-teal-700"></i> Agreed Payout Rates
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const a = selectedApp;
                      setSelectedApp(null);
                      openRateModal(a);
                    }}
                    className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    Edit Rates Table
                  </button>
                </div>
                {parseRates(selectedApp.agreed_rates).length > 0 ? (
                  <div className="border border-teal-200 rounded-xl overflow-hidden bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-teal-700 text-white font-bold text-[10px] uppercase">
                          <th className="py-2 px-3">Service / Modality</th>
                          <th className="py-2 px-3">Rate</th>
                          <th className="py-2 px-3">Unit</th>
                          <th className="py-2 px-3">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-teal-100">
                        {parseRates(selectedApp.agreed_rates).map((r, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-semibold text-gray-900">{r.service}</td>
                            <td className="py-2 px-3 font-bold text-teal-800">₹{r.rate}</td>
                            <td className="py-2 px-3 text-gray-600">{r.unit}</td>
                            <td className="py-2 px-3 text-gray-500">{r.notes}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 italic">No rates configured yet.</p>
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="px-5 py-2 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs hover:bg-gray-100 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('single')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Download candidate details as CSV"
                >
                  <i className="fas fa-file-csv text-emerald-600"></i>
                  <span>Download CSV</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const a = selectedApp;
                  setSelectedApp(null);
                  openApproveModal(a);
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <i className="fas fa-check"></i>
                <span>Approve & Set Rates</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. IMAGE ZOOM MODAL */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="max-w-2xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col p-2" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-2 flex justify-between items-center text-xs font-bold text-gray-700 border-b border-gray-100">
              <span>{zoomedImage.title}</span>
              <button onClick={() => setZoomedImage(null)} className="text-gray-400 hover:text-gray-800 text-xl font-bold cursor-pointer">
                &times;
              </button>
            </div>
            <div className="p-2 flex items-center justify-center overflow-hidden">
              <img src={zoomedImage.url} alt={zoomedImage.title} className="max-h-[75vh] w-auto object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
