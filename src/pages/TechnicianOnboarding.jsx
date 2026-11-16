import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';

const SKILL_OPTIONS = [
  'Portable X-Ray',
  '12-Lead ECG',
  'Holter Monitoring',
  'Blood Collection (Phlebotomy)',
  'Ultrasound Assistance',
  'PFT (Pulmonary Function Test)',
  'Vital Signs & Health Checkup',
  'ABG Sample Collection',
];

const QUALIFICATION_OPTIONS = [
  'Diploma in Medical Radiology & Imaging Technology (DMRIT)',
  'B.Sc Medical Imaging Technology (BMIT / B.Sc MIT)',
  'Diploma in Medical Laboratory Technology (DMLT)',
  'B.Sc Medical Laboratory Technology (BMLT)',
  'Diploma in General Nursing & Midwifery (GNM)',
  'B.Sc Nursing',
  'Certificate / Vocational in Radiography',
  'Diploma in Cardiac Care Technology',
  'Other Medical / Paramedical Qualification',
];

const EXPERIENCE_YEARS = [
  'Fresher (< 1 Year)',
  '1 - 2 Years',
  '2 - 4 Years',
  '4 - 7 Years',
  '7+ Years',
];

const WORK_LOCATIONS = [
  'Gurgaon / Gurugram (All Sectors)',
  'South Delhi',
  'West & Central Delhi',
  'North & East Delhi',
  'Noida & Greater Noida',
  'Faridabad',
  'Ghaziabad',
  'Other City / Location (Specify below)',
];

function LiveCameraModal({ onCapture, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturing, setCapturing] = useState(false);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported on this browser. Please use the file upload option below.');
      return;
    }

    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraReady(true);
      }
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setCameraError('Camera permission was denied. Please allow camera permissions in your browser or upload a photo.');
      } else {
        setCameraError('Could not start camera: ' + (err.message || 'Unknown error'));
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  React.useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const takeSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera not ready yet.');
      return;
    }

    setCapturing(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Failed to capture frame.');
      setCapturing(false);
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      setCapturing(false);
      if (!blob) {
        setCameraError('Failed to create image file.');
        return;
      }
      const file = new File([blob], `live-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
      stopCamera();
      onCapture(file, URL.createObjectURL(blob));
    }, 'image/jpeg', 0.92);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100 flex flex-col">
        <div className="px-5 py-4 bg-slate-900 text-white flex justify-between items-center">
          <div className="flex items-center gap-2">
            <i className="fas fa-camera text-[#00acc1]"></i>
            <h3 className="font-bold text-base">Capture Live Verification Photo</h3>
          </div>
          <button onClick={() => { stopCamera(); onClose(); }} className="text-gray-400 hover:text-white text-xl leading-none">
            &times;
          </button>
        </div>

        <div className="p-5 flex flex-col items-center">
          {cameraError ? (
            <div className="w-full bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 text-sm mb-4">
              <p className="font-bold mb-1"><i className="fas fa-exclamation-triangle mr-1"></i> Camera Error</p>
              <p>{cameraError}</p>
              <button onClick={startCamera} className="mt-3 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold">
                Retry Camera
              </button>
            </div>
          ) : (
            <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden shadow-inner flex items-center justify-center">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform -scale-x-100"></video>
              {!cameraReady && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-black/60">
                  <div className="animate-spin rounded-full h-8 w-8 border-2 border-cyan-400 border-t-transparent mb-2"></div>
                  <span className="text-xs">Starting camera...</span>
                </div>
              )}
              {cameraReady && (
                <div className="absolute inset-0 border-2 border-dashed border-white/40 pointer-events-none rounded-xl m-4 flex items-center justify-center">
                  <span className="text-white/70 text-xs bg-black/40 px-2 py-1 rounded">Position your face clearly</span>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-gray-500 mt-3 text-center">
            Look directly at the camera with clear lighting. This photo will be verified against your profile.
          </p>

          <div className="flex items-center gap-3 mt-4 w-full">
            <button
              type="button"
              onClick={() => { stopCamera(); onClose(); }}
              className="flex-1 py-2.5 px-4 border border-gray-300 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!cameraReady || capturing}
              onClick={takeSnapshot}
              className="flex-1 py-2.5 px-4 bg-gradient-to-r from-[#00acc1] to-blue-600 text-white rounded-xl font-bold text-sm hover:shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              <i className="fas fa-camera"></i>
              {capturing ? 'Capturing...' : 'Capture Photo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TechnicianOnboarding() {
  const [availableSkills, setAvailableSkills] = useState(SKILL_OPTIONS);
  const [formData, setFormData] = useState({
    full_name: '',
    mobile_number: '',
    email: '',
    gender: 'Male',
    dob: '',
    address: '',
    city: '',
    state: 'Haryana',
    pincode: '',
    work_location: '',
    custom_location: '',
    skills: [],
    custom_skill: '',
    education_qualification: '',
    custom_qualification: '',
    years_of_experience: '1 - 2 Years',
    experience_details: '',
    account_holder_name: '',
    bank_name: '',
    account_number: '',
    confirm_account_number: '',
    ifsc_code: '',
    branch_name: '',
    consent: false,
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [livePhotoFile, setLivePhotoFile] = useState(null);
  const [livePhotoPreview, setLivePhotoPreview] = useState('');

  const [showLiveCamera, setShowLiveCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSkillToggle = (skill) => {
    setFormData((prev) => {
      const exists = prev.skills.includes(skill);
      const updated = exists ? prev.skills.filter((s) => s !== skill) : [...prev.skills, skill];
      return { ...prev, skills: updated };
    });
  };

  const handleAddCustomSkill = () => {
    const trimmed = formData.custom_skill.trim();
    if (!trimmed) return;

    // Add to available skill pills if not already present
    if (!availableSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setAvailableSkills((prev) => [...prev, trimmed]);
    }

    // Auto-select this skill
    if (!formData.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setFormData((prev) => ({
        ...prev,
        skills: [...prev.skills, trimmed],
        custom_skill: '',
      }));
    } else {
      setFormData((prev) => ({ ...prev, custom_skill: '' }));
    }
  };

  const handleRemoveCustomSkill = (skillToRemove) => {
    setAvailableSkills((prev) => prev.filter((s) => s !== skillToRemove));
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove),
    }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit. Please choose a smaller photo.');
        return;
      }
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleLivePhotoFallback = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setLivePhotoFile(file);
      setLivePhotoPreview(URL.createObjectURL(file));
    }
  };

  const calculateAge = (dob) => {
    if (!dob) return null;
    const diff = Date.now() - new Date(dob).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Validations
    if (!formData.full_name.trim()) {
      setErrorMessage('Please enter your Full Name.');
      return;
    }
    if (!formData.mobile_number.trim() || formData.mobile_number.replace(/\D/g, '').length < 10) {
      setErrorMessage('Please enter a valid 10-digit Mobile Number.');
      return;
    }
    if (!formData.address.trim()) {
      setErrorMessage('Please provide your residential Address.');
      return;
    }
    if (!formData.work_location) {
      setErrorMessage('Please select or specify your Current Work Location.');
      return;
    }
    if (formData.work_location === 'Other City / Location (Specify below)' && !formData.custom_location.trim()) {
      setErrorMessage('Please specify your Current Work Location.');
      return;
    }
    if (formData.skills.length === 0) {
      setErrorMessage('Please select at least one Work Skill / Modality.');
      return;
    }
    if (!formData.education_qualification) {
      setErrorMessage('Please select your Educational Qualification.');
      return;
    }
    if (!photoFile) {
      setErrorMessage('Please upload your Profile / Passport Photo.');
      return;
    }
    if (!livePhotoFile) {
      setErrorMessage('Please capture or upload your Live Verification Photo.');
      return;
    }
    if (formData.account_number && formData.account_number !== formData.confirm_account_number) {
      setErrorMessage('Bank Account Numbers do not match. Please verify.');
      return;
    }
    if (!formData.consent) {
      setErrorMessage('Please accept the background verification & declaration checkbox.');
      return;
    }

    setLoading(true);

    try {
      const payload = new FormData();
      payload.append('full_name', formData.full_name.trim());
      payload.append('mobile_number', formData.mobile_number.trim());
      payload.append('email', formData.email.trim());
      payload.append('gender', formData.gender);
      payload.append('dob', formData.dob || '');
      payload.append('address', formData.address.trim());
      payload.append('city', formData.city.trim());
      payload.append('state', formData.state.trim());
      payload.append('pincode', formData.pincode.trim());

      const finalLocation = formData.work_location === 'Other City / Location (Specify below)' && formData.custom_location
        ? formData.custom_location.trim()
        : (formData.custom_location
          ? `${formData.work_location} (${formData.custom_location.trim()})`
          : formData.work_location || formData.city.trim() || 'NCR');
      payload.append('work_location', finalLocation);

      payload.append('skills', JSON.stringify(formData.skills));

      const finalQual = formData.education_qualification === 'Other Medical / Paramedical Qualification' && formData.custom_qualification
        ? formData.custom_qualification.trim()
        : formData.education_qualification;
      payload.append('education_qualification', finalQual);

      payload.append('years_of_experience', formData.years_of_experience);
      payload.append('experience_details', formData.experience_details.trim());

      payload.append('account_holder_name', formData.account_holder_name.trim());
      payload.append('bank_name', formData.bank_name.trim());
      payload.append('account_number', formData.account_number.trim());
      payload.append('ifsc_code', formData.ifsc_code.trim().toUpperCase());
      payload.append('branch_name', formData.branch_name.trim());

      payload.append('photo', photoFile);
      payload.append('live_photo', livePhotoFile);

      const response = await axiosInstance.post(ENDPOINTS.TECHNICIAN_ONBOARDING_SUBMIT, payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (response.data.Success) {
        setSubmittedApp({
          id: response.data.id,
          name: formData.full_name,
          mobile: formData.mobile_number,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setErrorMessage(response.data.Message || 'Failed to submit application. Please try again.');
      }
    } catch (err) {
      console.error('Submission error:', err);
      const apiMsg = err.response?.data?.Message || err.response?.data?.detail || 'Error connecting to server. Please try again.';
      setErrorMessage(apiMsg);
    } finally {
      setLoading(false);
    }
  };

  const calculatedAge = calculateAge(formData.dob);

  return (
    <>
      <Helmet>
        <title>Join as Diagnostic Technician | XRAi Digital Onboarding</title>
        <meta name="description" content="Apply to join XRAi Digital as a mobile diagnostic technician. Home-visit X-Ray, ECG, Holter, Blood collection opportunities." />
      </Helmet>

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-[#172554] via-[#1e3a8a] to-[#008ba3] text-white py-14 px-4 sm:px-6 relative overflow-hidden">
        <div className="max-w-4xl mx-auto relative z-10 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#00acc1]/20 text-cyan-200 border border-cyan-300/30 mb-4">
            <i className="fas fa-stethoscope"></i> Diagnostic Field Partner Network
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-4 drop-shadow-sm">
            Join XRAi Digital as a Field Technician
          </h1>
          <p className="text-base sm:text-lg text-cyan-100 max-w-2xl mx-auto leading-relaxed">
            Deliver essential diagnostics — X-Ray, ECG, Phlebotomy, and Health Checks — directly to patient homes. Enjoy flexible assignments, transparent payouts, and verified field support.
          </p>
        </div>
      </div>

      <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">

          {/* Success Screen */}
          {submittedApp ? (
            <div className="bg-white rounded-3xl shadow-xl p-8 sm:p-12 text-center border border-emerald-100">
              <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-4xl mb-6 shadow-sm">
                <i className="fas fa-check"></i>
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                Application Submitted Successfully
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-4 mb-2">
                Thank You, {submittedApp.name}!
              </h2>
              <p className="text-gray-600 max-w-lg mx-auto text-sm sm:text-base leading-relaxed mb-6">
                Your onboarding application has been submitted successfully and received by our team.
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 max-w-md mx-auto text-left text-sm text-gray-700 space-y-3 mb-8">
                <h4 className="font-bold text-slate-800 text-base border-b pb-2 flex items-center gap-2">
                  <i className="fas fa-clipboard-check text-[#00acc1]"></i> Next Steps:
                </h4>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-cyan-100 text-cyan-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                  <p>Our operations team will review your qualifications and live photo verification within <strong>24 to 48 hours</strong>.</p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-cyan-100 text-cyan-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                  <p>You will receive a confirmation call or WhatsApp on <strong>{submittedApp.mobile}</strong> to schedule onboarding & app credentials.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  to="/"
                  className="px-6 py-3 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 transition-colors shadow-md"
                >
                  Return to Home
                </Link>
                <button
                  onClick={() => {
                    setSubmittedApp(null);
                    window.location.reload();
                  }}
                  className="px-6 py-3 rounded-xl border border-gray-300 text-gray-700 font-bold text-sm hover:bg-gray-100 transition-colors"
                >
                  Submit Another Application
                </button>
              </div>
            </div>
          ) : (
            /* Onboarding Form */
            <form onSubmit={handleSubmit} className="space-y-8">
              {errorMessage && (
                <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-r-xl text-red-700 text-sm font-semibold flex items-center gap-2 shadow-sm">
                  <i className="fas fa-exclamation-circle text-lg shrink-0"></i>
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. Personal Information */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6 sm:p-8">
                <div className="flex items-center gap-3 border-b border-gray-100 pb-4 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-[#00acc1] flex items-center justify-center font-bold text-lg">
                    1
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Personal Information</h3>
                    <p className="text-xs text-gray-500">Provide your basic contact and identity details</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="full_name"
                      required
                      placeholder="e.g. Rahul Sharma"
                      value={formData.full_name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-gray-500 font-semibold text-sm">+91</span>
                      <input
                        type="tel"
                        name="mobile_number"
                        required
                        maxLength={10}
                        placeholder="10-digit phone"
                        value={formData.mobile_number}
                        onChange={(e) => setFormData(p => ({ ...p, mobile_number: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                        className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      name="email"
                      placeholder="e.g. rahul.sharma@example.com"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Gender <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm bg-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Date of Birth <span className="text-red-500">*</span>
                      {calculatedAge !== null && (
                        <span className="ml-2 text-cyan-700 font-bold normal-case">({calculatedAge} yrs old)</span>
                      )}
                    </label>
                    <input
                      type="date"
                      name="dob"
                      required
                      value={formData.dob}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Full Residential Address <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="address"
                      required
                      rows={2}
                      placeholder="House/Flat No., Street, Landmark, Colony/Area"
                      value={formData.address}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                    ></textarea>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="city"
                      required
                      placeholder="e.g. Gurugram"
                      value={formData.city}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        State
                      </label>
                      <input
                        type="text"
                        name="state"
                        value={formData.state}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Pincode
                      </label>
                      <input
                        type="text"
                        name="pincode"
                        maxLength={6}
                        placeholder="6 digits"
                        value={formData.pincode}
                        onChange={(e) => setFormData(p => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Work Profile, Skills & Experience */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6 sm:p-8">
                <div className="flex items-center gap-3 border-b border-gray-100 pb-4 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-[#00acc1] flex items-center justify-center font-bold text-lg">
                    2
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Skills, Education & Experience</h3>
                    <p className="text-xs text-gray-500">Highlight your clinical expertise and background</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Current Work Location */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Current Work Location <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="work_location"
                      required
                      value={formData.work_location}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm bg-white"
                    >
                      <option value="">-- Select Current Operating Area / City --</option>
                      {WORK_LOCATIONS.map((loc, idx) => (
                        <option key={idx} value={loc}>{loc}</option>
                      ))}
                    </select>

                    {formData.work_location === 'Other City / Location (Specify below)' ? (
                      <input
                        type="text"
                        name="custom_location"
                        required
                        placeholder="Please specify your current city / work location (e.g. Jaipur, Lucknow, Chandigarh)"
                        value={formData.custom_location}
                        onChange={handleInputChange}
                        className="w-full mt-2 px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                      />
                    ) : (
                      <input
                        type="text"
                        name="custom_location"
                        placeholder="Current Hospital / Diagnostic Centre / Area Name (Optional)"
                        value={formData.custom_location}
                        onChange={handleInputChange}
                        className="w-full mt-2 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-[#00acc1] text-xs text-gray-700 bg-gray-50/50"
                      />
                    )}
                  </div>

                  {/* Skills / Area of Work */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                        Work Skills / Modalities You Can Perform <span className="text-red-500">*</span>
                      </label>
                      <span className="text-xs text-gray-400">Click to select all skills you can perform</span>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {availableSkills.map((skill, idx) => {
                        const isSelected = formData.skills.includes(skill);
                        const isCustom = !SKILL_OPTIONS.includes(skill);
                        return (
                          <div key={idx} className="inline-flex items-center">
                            <button
                              type="button"
                              onClick={() => handleSkillToggle(skill)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${isSelected
                                  ? 'bg-[#00acc1] text-white border-[#00acc1] shadow-sm'
                                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                                }`}
                            >
                              <i className={`fas ${isSelected ? 'fa-check' : 'fa-plus'} text-[10px]`}></i>
                              <span>{skill}</span>
                            </button>
                            {isCustom && (
                              <button
                                type="button"
                                title="Delete this custom skill"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveCustomSkill(skill);
                                }}
                                className="ml-1 text-gray-400 hover:text-red-500 text-xs px-1 py-1 rounded cursor-pointer"
                              >
                                <i className="fas fa-times"></i>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Custom Skill Input */}
                    <div className="flex gap-2 mt-3 max-w-md">
                      <input
                        type="text"
                        name="custom_skill"
                        placeholder="Type another skill and click Add (e.g. Audiometry, DEXA)"
                        value={formData.custom_skill}
                        onChange={handleInputChange}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSkill();
                          }
                        }}
                        className="flex-1 px-3.5 py-2 rounded-xl border border-gray-300 text-xs focus:ring-2 focus:ring-[#00acc1] focus:border-transparent"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSkill}
                        className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <i className="fas fa-plus text-[10px]"></i>
                        <span>Add Skill</span>
                      </button>
                    </div>

                    {/* Selected Skills summary badges */}
                    {formData.skills.length > 0 && (
                      <div className="mt-3 p-3 bg-cyan-50/70 border border-cyan-200/80 rounded-xl">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-[11px] font-bold text-cyan-900 uppercase tracking-wider">
                            Selected Skills ({formData.skills.length}):
                          </p>
                          <span className="text-[10px] text-cyan-700">Click &times; to unselect</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {formData.skills.map((s, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-white text-cyan-900 border border-cyan-300 rounded-lg text-xs font-semibold shadow-2xs"
                            >
                              <i className="fas fa-check-circle text-[#00acc1] text-[10px]"></i>
                              <span>{s}</span>
                              <button
                                type="button"
                                onClick={() => handleSkillToggle(s)}
                                className="text-gray-400 hover:text-red-500 ml-1 font-bold cursor-pointer"
                                title="Remove from selected"
                              >
                                &times;
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Education Qualification */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Educational / Technical Qualification <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="education_qualification"
                      required
                      value={formData.education_qualification}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] focus:border-transparent text-sm bg-white"
                    >
                      <option value="">-- Select Your Highest Relevant Qualification --</option>
                      {QUALIFICATION_OPTIONS.map((qual, idx) => (
                        <option key={idx} value={qual}>{qual}</option>
                      ))}
                    </select>

                    {formData.education_qualification === 'Other Medical / Paramedical Qualification' && (
                      <input
                        type="text"
                        name="custom_qualification"
                        placeholder="Specify your course / degree / diploma title"
                        value={formData.custom_qualification}
                        onChange={handleInputChange}
                        className="w-full mt-2 px-4 py-2 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                      />
                    )}
                  </div>

                  {/* Experience Years & Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Total Experience <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="years_of_experience"
                        value={formData.years_of_experience}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm bg-white"
                      >
                        {EXPERIENCE_YEARS.map((yr, idx) => (
                          <option key={idx} value={yr}>{yr}</option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Experience Details
                      </label>
                      <textarea
                        name="experience_details"
                        rows={2}
                        placeholder="Hospital/Clinic names, portable equipment models handled (e.g. Allengers 100mA, BPL ECG), key duties"
                        value={formData.experience_details}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                      ></textarea>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Photo & Live Photo Capture */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6 sm:p-8">
                <div className="flex items-center gap-3 border-b border-gray-100 pb-4 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-[#00acc1] flex items-center justify-center font-bold text-lg">
                    3
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Photo & Live Verification</h3>
                    <p className="text-xs text-gray-500">Upload profile photo and capture live selfie verification</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Regular Profile Photo */}
                  <div className="p-5 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-center bg-gray-50/50 hover:bg-gray-50 transition-colors">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-3">
                      1. Profile Photo (Passport Style) <span className="text-red-500">*</span>
                    </span>

                    {photoPreview ? (
                      <div className="relative mb-3">
                        <img
                          src={photoPreview}
                          alt="Profile Preview"
                          className="w-28 h-28 object-cover rounded-2xl shadow-md border-2 border-white"
                        />
                        <button
                          type="button"
                          onClick={() => { setPhotoFile(null); setPhotoPreview(''); }}
                          className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs shadow-md"
                        >
                          &times;
                        </button>
                      </div>
                    ) : (
                      <div className="w-20 h-20 bg-cyan-50 text-[#00acc1] rounded-2xl flex items-center justify-center text-3xl mb-3">
                        <i className="fas fa-id-badge"></i>
                      </div>
                    )}

                    <label className="cursor-pointer px-4 py-2 bg-white border border-gray-300 text-gray-700 font-bold text-xs rounded-xl shadow-xs hover:bg-gray-100 transition-colors">
                      <i className="fas fa-upload mr-1.5 text-cyan-600"></i>
                      {photoPreview ? 'Change Photo' : 'Select Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                    </label>
                    <p className="text-[11px] text-gray-400 mt-2">JPG, PNG up to 5MB</p>
                  </div>

                  {/* Live Photo (Webcam / Selfie) */}
                  <div className="p-5 border-2 border-dashed border-cyan-200 rounded-2xl flex flex-col items-center justify-center text-center bg-cyan-50/30 hover:bg-cyan-50/50 transition-colors">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#008ba3] mb-3">
                      2. Live Verification Photo <span className="text-red-500">*</span>
                    </span>

                    {livePhotoPreview ? (
                      <div className="relative mb-3">
                        <img
                          src={livePhotoPreview}
                          alt="Live Capture Preview"
                          className="w-28 h-28 object-cover rounded-2xl shadow-md border-2 border-[#00acc1]"
                        />
                        <button
                          type="button"
                          onClick={() => { setLivePhotoFile(null); setLivePhotoPreview(''); }}
                          className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs shadow-md"
                        >
                          &times;
                        </button>
                      </div>
                    ) : (
                      <div className="w-20 h-20 bg-white text-[#00acc1] rounded-2xl flex items-center justify-center text-3xl mb-3 border border-cyan-200 shadow-xs">
                        <i className="fas fa-camera"></i>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLiveCamera(true)}
                        className="px-4 py-2 bg-[#00acc1] text-white font-bold text-xs rounded-xl shadow-xs hover:bg-[#008ba3] transition-colors flex items-center gap-1.5"
                      >
                        <i className="fas fa-video"></i>
                        {livePhotoPreview ? 'Retake Live Selfie' : 'Open Camera & Snap'}
                      </button>

                      {/* Fallback Camera Upload for mobile */}
                      <label className="cursor-pointer px-3 py-2 bg-white border border-gray-300 text-gray-700 font-bold text-xs rounded-xl shadow-xs hover:bg-gray-100 transition-colors" title="Snap with Phone Camera">
                        <i className="fas fa-mobile-alt"></i>
                        <input
                          type="file"
                          accept="image/*"
                          capture="user"
                          className="hidden"
                          onChange={handleLivePhotoFallback}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-2">Take an instant live selfie for identity check</p>
                  </div>
                </div>
              </div>

              {/* 4. Bank Details */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6 sm:p-8">
                <div className="flex items-center gap-3 border-b border-gray-100 pb-4 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-[#00acc1] flex items-center justify-center font-bold text-lg">
                    4
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Bank Account Details</h3>
                    <p className="text-xs text-gray-500">For direct payout settlements per completed diagnostic visit</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      name="account_holder_name"
                      placeholder="As per bank passbook / statement"
                      value={formData.account_holder_name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      name="bank_name"
                      placeholder="e.g. HDFC Bank / State Bank of India"
                      value={formData.bank_name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Bank Account Number
                    </label>
                    <input
                      type="text"
                      name="account_number"
                      placeholder="Enter account number"
                      value={formData.account_number}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Confirm Account Number
                    </label>
                    <input
                      type="text"
                      name="confirm_account_number"
                      placeholder="Re-enter account number"
                      value={formData.confirm_account_number}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm font-mono focus:ring-2 focus:ring-[#00acc1] ${formData.confirm_account_number && formData.account_number !== formData.confirm_account_number
                          ? 'border-red-400 bg-red-50/50'
                          : 'border-gray-300'
                        }`}
                    />
                    {formData.confirm_account_number && formData.account_number !== formData.confirm_account_number && (
                      <p className="text-[11px] text-red-500 mt-1">Account numbers do not match</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      name="ifsc_code"
                      placeholder="e.g. HDFC0001234"
                      maxLength={11}
                      value={formData.ifsc_code}
                      onChange={(e) => setFormData(p => ({ ...p, ifsc_code: e.target.value.toUpperCase() }))}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm uppercase font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Branch Name
                    </label>
                    <input
                      type="text"
                      name="branch_name"
                      placeholder="e.g. Sector 50, Gurgaon"
                      value={formData.branch_name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#00acc1] text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Declaration & Submit */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-200/80 p-6 sm:p-8">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="consent"
                    checked={formData.consent}
                    onChange={handleInputChange}
                    className="mt-1 w-5 h-5 rounded border-gray-300 text-[#00acc1] focus:ring-[#00acc1]"
                  />
                  <span className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                    I solemnly declare that all information, education credentials, and experience details provided above are true and authentic to the best of my knowledge. I authorize <strong>XRAi Digital / U4RAD Technologies Pvt Ltd</strong> to conduct background & document verification.
                  </span>
                </label>

                <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p className="text-xs text-gray-400 text-center sm:text-left">
                    <i className="fas fa-lock mr-1"></i> Your personal & banking data is securely encrypted under DPDP privacy standards.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:w-auto px-10 py-3.5 bg-gradient-to-r from-[#00acc1] via-cyan-600 to-blue-600 text-white font-extrabold text-base rounded-xl shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <i className="fas fa-spinner fa-spin"></i>
                        <span>Submitting Application...</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-paper-plane"></i>
                        <span>Submit Application</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Live Camera Modal */}
      {showLiveCamera && (
        <LiveCameraModal
          onCapture={(file, previewUrl) => {
            setLivePhotoFile(file);
            setLivePhotoPreview(previewUrl);
            setShowLiveCamera(false);
          }}
          onClose={() => setShowLiveCamera(false)}
        />
      )}
    </>
  );
}

export default TechnicianOnboarding;
