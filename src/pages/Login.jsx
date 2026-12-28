import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';

function Login() {
  const [formData, setFormData] = useState({
    MobileNumber: '',
    MPIN: ''
  });
  const [loading, setLoading] = useState(false);
  const [loginMethod, setLoginMethod] = useState('password');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtp, setLoginOtp] = useState('');
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpMsg, setOtpMsg] = useState('');
  const [resetStep, setResetStep] = useState(1);
  const [resetData, setResetData] = useState({
    email: '',
    newPassword: '',
    confirmPassword: ''
  });

  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.MobileNumber || !formData.MPIN) {
      alert("Please enter mobile number and password.");
      return;
    }

    setLoading(true);
    let normalErrorMsg = '';

    try {
      // 1) Try XRAi Normal Login first
      try {
        const res = await axiosInstance.post(ENDPOINTS.LOGIN, formData);
        if (res.data.Success === true) {
          sessionStorage.setItem('Token', res.data.Token);
          sessionStorage.setItem('UserName', res.data.UserName);
          sessionStorage.setItem('FullName', res.data.FullName);
          sessionStorage.setItem('UserType', res.data.UserType);
          sessionStorage.setItem('UserID', res.data.UserID);
          sessionStorage.setItem('Age', res.data.Age || '');
          sessionStorage.setItem('Gender', res.data.Gender || '');
          sessionStorage.setItem('MobileNumber', res.data.MobileNumber || res.data.UserName || '');

          const uType = (res.data.UserType || '').toLowerCase();
          // Only persist in localStorage for native mobile APK stability; on Web, clean any legacy tokens
          const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
          if (isNative && uType === 'technician') {
            localStorage.setItem('Token', res.data.Token);
            localStorage.setItem('UserName', res.data.UserName);
            localStorage.setItem('FullName', res.data.FullName || '');
            localStorage.setItem('UserType', res.data.UserType);
            localStorage.setItem('UserID', String(res.data.UserID || ''));
          } else {
            localStorage.removeItem('Token');
            localStorage.removeItem('UserType');
          }
          if (uType === "admin") {
            navigate('/admin/dashboard', { replace: true });
          } else if (uType === "superadmin") {
            navigate('/superadmin/dashboard', { replace: true });
          } else if (uType === "consultant admin" || uType === "consultantadmin" || uType === "consultant_admin") {
            navigate('/consultant-admin', { replace: true });
          } else if (uType === "technician admin" || uType === "technicianadmin" || uType === "technician_admin") {
            navigate('/technician-admin/dashboard', { replace: true });
          } else if (uType === "accounts" || uType === "accounts admin" || uType === "accountsadmin" || uType === "accounts_admin") {
            navigate('/accounts/dashboard', { replace: true });
          } else if (uType === "consultant") {
            navigate('/consultant/exam', { replace: true });
          } else if (uType === "partner") {
            navigate('/partner/dashboard', { replace: true });
          } else if (uType === "technician") {
            navigate('/technician/dashboard', { replace: true });
          } else {
            navigate('/patient/dashboard', { replace: true });
          }
          return;
        }
        normalErrorMsg = res.data.message || res.data.Message || '';
      } catch (err) {
        if (err?.response?.status === 403) {
          alert(err?.response?.data?.message || err?.response?.data?.Message || "Account is inactive.");
          return;
        }
        normalErrorMsg = err?.response?.data?.message || err?.response?.data?.Message || '';
      }

      // 2) Fallback: Try CampManager Login
      let campErrorMsg = '';
      try {
        const campRes = await axios.post(ENDPOINTS.CAMPMANAGER_LOGIN, {
          email: formData.MobileNumber,
          password: formData.MPIN,
        });

        const campData = campRes.data;

        if (campData && campData.success === true && campData.token) {
          sessionStorage.setItem('Token', campData.token);
          sessionStorage.setItem('UserName', campData.email || formData.MobileNumber);
          sessionStorage.setItem('FullName', campData.name || '');
          sessionStorage.setItem('UserID', String(campData.user_id || ''));
          sessionStorage.setItem('ClientID', campData.client_id || '');
          sessionStorage.setItem('Email', campData.email || '');
          sessionStorage.setItem('ContactNumber', campData.contact_number || '');
          sessionStorage.setItem('Groups', JSON.stringify(campData.groups || []));
          // Keep UserType as ChannelPartner for route guard
          sessionStorage.setItem('UserType', 'ChannelPartner');
          // Also persist for dashboard display
          sessionStorage.setItem('ChannelDashboard', campData.dashboard || '/channel-partner/dashboard');
          sessionStorage.setItem('MobileNumber', campData.contact_number || campData.email || formData.MobileNumber);

          const groups = campData.groups || [];
          if (groups.includes('ChannelPartner')) {
            navigate('/channel-partner/dashboard', { replace: true });
          } else if (campData.dashboard) {
            navigate(campData.dashboard, { replace: true });
          } else {
            navigate('/channel-partner/dashboard', { replace: true });
          }
          return;
        }
        campErrorMsg = campData?.message || campData?.Message || '';
      } catch (campErr) {
        campErrorMsg = campErr?.response?.data?.message || campErr?.response?.data?.detail || campErr?.response?.data?.error || '';
      }

      const isNotRegisteredOnXrai = normalErrorMsg.toLowerCase().includes('not registered');
      alert(
        (isNotRegisteredOnXrai ? (campErrorMsg || normalErrorMsg) : (normalErrorMsg || campErrorMsg)) ||
        "Login failed. Please check credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendLoginOtp = async () => {
    if (!formData.MobileNumber) {
      alert("Please enter mobile number.");
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.post(ENDPOINTS.SEND_LOGIN_OTP, { mobile: formData.MobileNumber });
      if (res.data.StatusCode === true) {
        alert(res.data.Message);
        setLoginOtpSent(true);
      } else {
        alert(res.data.Message || "Failed to send OTP.");
      }
    } catch (err) {
      alert("Error sending OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleLoginWithOtp = async () => {
    if (!formData.MobileNumber || !loginOtp) {
      alert("Please enter mobile number and OTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.post(ENDPOINTS.LOGIN_WITH_OTP, { mobile: formData.MobileNumber, otp: loginOtp });
      if (res.data.Success === true) {
        sessionStorage.setItem('Token', res.data.Token);
        sessionStorage.setItem('UserName', res.data.UserName);
        sessionStorage.setItem('FullName', res.data.FullName);
        sessionStorage.setItem('UserType', res.data.UserType);
        sessionStorage.setItem('UserID', res.data.UserID);
        sessionStorage.setItem('Age', res.data.Age || '');
        sessionStorage.setItem('Gender', res.data.Gender || '');
        sessionStorage.setItem('MobileNumber', res.data.MobileNumber || res.data.UserName || '');

        // Persist token and UserID for APK stability when logging in via OTP
        const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
        const uType = (res.data.UserType || '').toLowerCase();
        if (isNative && uType === 'technician') {
          localStorage.setItem('Token', res.data.Token);
          localStorage.setItem('UserName', res.data.UserName);
          localStorage.setItem('FullName', res.data.FullName || '');
          localStorage.setItem('UserType', res.data.UserType);
          localStorage.setItem('UserID', String(res.data.UserID || ''));
        }

        if (uType === "admin") {
          navigate('/admin/dashboard', { replace: true });
        } else if (uType === "superadmin") {
          navigate('/superadmin/dashboard', { replace: true });
        } else if (uType === "consultant admin" || uType === "consultantadmin" || uType === "consultant_admin") {
          navigate('/consultant-admin', { replace: true });
        } else if (uType === "technician admin" || uType === "technicianadmin" || uType === "technician_admin") {
          navigate('/technician-admin/dashboard', { replace: true });
        } else if (uType === "accounts" || uType === "accounts admin" || uType === "accountsadmin" || uType === "accounts_admin") {
          navigate('/accounts/dashboard', { replace: true });
        } else if (uType === "consultant") {
          navigate('/consultant/exam', { replace: true });
        } else if (uType === "partner") {
          navigate('/partner/dashboard', { replace: true });
        } else if (uType === "technician") {
          navigate('/technician/dashboard', { replace: true });
        } else {
          navigate('/patient/dashboard', { replace: true });
        }
      } else {
        alert(res.data.message || "Invalid OTP.");
      }
    } catch (err) {
      alert("Error logging in with OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!formData.MobileNumber) {
      alert("Please enter mobile number first.");
      return;
    }

    // In our simplified mock, we will just send an OTP if the user exists
    setLoading(true);
    try {
      // For forgot password, we can reuse send_otp or a specific endpoint
      // Let's call our newly mapped auth/send_otp for now (in production, we'd have a forget_mpin that checks if user exists before sending OTP).
      const res = await axiosInstance.post(ENDPOINTS.FORGET_MPIN, { mobile: formData.MobileNumber });
      if (res.data.StatusCode === true) {
        alert(res.data.Message);
        setOtpMsg(`OTP has been sent to ${formData.MobileNumber}. Kindly verify OTP to reset password.`);
        setResetStep(1);
        setShowOtpModal(true);
      } else {
        alert(res.data.Message || "Failed to send OTP.");
      }
    } catch (err) {
      alert("Error processing request");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp) {
      alert("Please enter OTP.");
      return;
    }

    setOtpLoading(true);
    try {
      const verifyRes = await axiosInstance.post(ENDPOINTS.VERIFY_OTP, {
        mobile: formData.MobileNumber,
        otp: otp
      });

      if (verifyRes.data === true || verifyRes.data?.Success === true || verifyRes.data?.StatusCode === true) {
        setResetStep(2);
      } else {
        alert(verifyRes.data?.Message || "Invalid OTP. Please retry with valid OTP.");
      }
    } catch (err) {
      const msg = err?.response?.data?.Message || "Invalid or expired OTP. Please retry.";
      alert(msg);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetData.newPassword || !resetData.confirmPassword) {
      alert("All fields are required.");
      return;
    }
    if (resetData.newPassword !== resetData.confirmPassword) {
      alert("Passwords do not match.");
      return;
    }
    setOtpLoading(true);
    try {
      const res = await axiosInstance.post(ENDPOINTS.UPDATE_PASSWORD, {
        mobile: formData.MobileNumber,
        new_password: resetData.newPassword,
        otp: otp
      });
      if (res.data.Success) {
        alert("Password updated successfully.");
        setShowOtpModal(false);
      } else {
        alert(res.data.Message);
      }
    } catch (e) {
      alert("Error updating password.");
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-6 flex items-center justify-center p-4 font-sans">
      <div className="bg-white shadow-xl rounded-2xl w-full max-w-4xl flex overflow-hidden">

        {/* Left Side: Form */}
        <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col justify-center">
          <div className="mb-8 text-center md:text-left">
            <h3 className="text-3xl font-bold text-[#00acc1] bg-clip-text text-transparent bg-gradient-to-r from-cyan-500 to-blue-500">Welcome</h3>
            <p className="text-gray-500 text-sm mt-2">Enter your Mobile Number / Username and Password to sign in</p>
          </div>

          <div className="flex bg-gray-100 p-1 rounded-xl mb-8">
            <button
              type="button"
              className={`flex-1 py-2.5 font-bold text-sm text-center rounded-lg transition-all ${loginMethod === 'password' ? 'bg-white shadow-md text-[#00acc1]' : 'text-gray-500 hover:text-gray-800'}`}
              onClick={() => setLoginMethod('password')}
            >
              Login with Password
            </button>
            <button
              type="button"
              className={`flex-1 py-2.5 font-bold text-sm text-center rounded-lg transition-all ${loginMethod === 'otp' ? 'bg-white shadow-md text-[#00acc1]' : 'text-gray-500 hover:text-gray-800'}`}
              onClick={() => { setLoginMethod('otp'); setLoginOtpSent(false); }}
            >
              Login with OTP
            </button>
          </div>

          <form className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Mobile Number / Username</label>
              <input type="text" name="MobileNumber" placeholder="Mobile Number / Username" value={formData.MobileNumber} onChange={handleChange} className="w-full border border-[#b2ebf2] rounded-xl px-4 py-3 focus:outline-none focus:border-[#00acc1]" />
            </div>

            {loginMethod === 'password' ? (
              <>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
                  <input type="password" name="MPIN" placeholder="Password" value={formData.MPIN} onChange={handleChange} className="w-full border border-[#b2ebf2] rounded-xl px-4 py-3 focus:outline-none focus:border-[#00acc1]" />

                  <div className="flex justify-between items-center mt-2">
                    <button type="button" onClick={handleForgotPassword} className="text-[#00acc1] text-sm hover:underline font-semibold cursor-pointer">
                      Forgot Password?
                    </button>
                    <Link to="/register" className="text-blue-600 text-sm hover:underline font-semibold">
                      Don't have an account? Sign up
                    </Link>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input type="checkbox" id="rememberMe" className="w-4 h-4 text-[#00acc1]" />
                  <label htmlFor="rememberMe" className="text-sm text-gray-600 font-semibold">Remember me</label>
                </div>

                <button type="button" onClick={handleLogin} disabled={loading} className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-3 rounded-xl mt-6 hover:shadow-lg transition-all">
                  {loading ? 'Signing in...' : 'Sign in'}
                </button>
              </>
            ) : (
              <>
                {loginOtpSent && (
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Enter OTP</label>
                    <input type="text" placeholder="OTP" value={loginOtp} onChange={(e) => setLoginOtp(e.target.value)} className="w-full border border-[#b2ebf2] rounded-xl px-4 py-3 focus:outline-none focus:border-[#00acc1]" />
                  </div>
                )}

                <div className="flex justify-end mt-2">
                  <Link to="/register" className="text-blue-600 text-sm hover:underline font-semibold">
                    Don't have an account? Sign up
                  </Link>
                </div>

                {!loginOtpSent ? (
                  <button type="button" onClick={handleSendLoginOtp} disabled={loading} className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-3 rounded-xl mt-6 hover:shadow-lg transition-all">
                    {loading ? 'Sending...' : 'Send OTP'}
                  </button>
                ) : (
                  <button type="button" onClick={handleLoginWithOtp} disabled={loading} className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold py-3 rounded-xl mt-6 hover:shadow-lg transition-all">
                    {loading ? 'Signing in...' : 'Sign in'}
                  </button>
                )}
              </>
            )}
          </form>
        </div>

        {/* Right Side: Welcome Banner */}
        <div className="hidden md:flex w-1/2 bg-gradient-to-br from-[#00acc1] to-blue-600 p-12 flex-col justify-center items-center text-white text-center relative overflow-hidden">
          {/* Decorative circles */}
          <div className="absolute top-[-10%] left-[-10%] w-64 h-64 bg-white opacity-10 rounded-full blur-2xl"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-80 h-80 bg-cyan-300 opacity-20 rounded-full blur-3xl"></div>

          <div className="relative z-10 flex flex-col items-center space-y-6">
            <div className="bg-white px-6 py-4 rounded-2xl shadow-xl inline-block mb-2">
              <img src="https://xraidigital.com/Content/images/logo.png" alt="XRAI Digital Logo" className="h-14 object-contain" />
            </div>

            <h2 className="text-3xl font-extrabold tracking-tight">Welcome to XRAi Digital</h2>
            <p className="text-lg text-cyan-50 font-medium max-w-md mx-auto leading-relaxed">
              Pioneering the future of digital healthcare. We seamlessly connect advanced diagnostic services with patients everywhere—empowering you with fast, secure, and accessible health management tools.
            </p>
          </div>
        </div>
      </div>

      {/* OTP / Reset Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-[90%] max-w-md">
            <h4 className="text-xl font-bold text-gray-800 mb-4 border-b pb-2">
              {resetStep === 1 ? 'Verify OTP' : 'Reset Password'}
            </h4>

            {resetStep === 1 ? (
              <>
                <p className="text-sm text-gray-600 mb-4 font-semibold">{otpMsg}</p>
                <div className="flex gap-4 items-center">
                  <input type="number" placeholder="Enter OTP" value={otp} onChange={(e) => setOtp(e.target.value)} className="flex-1 border border-[#b2ebf2] rounded-lg px-4 py-2 focus:outline-none focus:border-[#00acc1]" />
                  <button type="button" onClick={handleVerifyOtp} disabled={otpLoading} className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold px-6 py-2 rounded-lg hover:shadow-lg transition-all">
                    {otpLoading ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-4">
                <input type="password" placeholder="New Password" value={resetData.newPassword} onChange={(e) => setResetData({ ...resetData, newPassword: e.target.value })} className="w-full border border-[#b2ebf2] rounded-lg px-4 py-2 focus:outline-none focus:border-[#00acc1]" />
                <input type="password" placeholder="Verify Password" value={resetData.confirmPassword} onChange={(e) => setResetData({ ...resetData, confirmPassword: e.target.value })} className="w-full border border-[#b2ebf2] rounded-lg px-4 py-2 focus:outline-none focus:border-[#00acc1]" />
                <button type="button" onClick={handleResetPassword} disabled={otpLoading} className="bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold px-6 py-2 rounded-lg hover:shadow-lg transition-all">
                  {otpLoading ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setShowOtpModal(false)} className="text-gray-500 hover:text-gray-800 font-semibold px-4 py-2 border rounded-lg">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;
