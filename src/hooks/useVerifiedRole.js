import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../api/axiosInstance';
import { ENDPOINTS } from '../api/endpoints';

/**
 * Verifies the user's session and role directly against the backend signed token
 * before authorizing privileged or protected layout rendering (VAPT-04).
 * Never trusts client-side sessionStorage/localStorage UserType values alone.
 */
export function useVerifiedRole(allowedRoles, { restoreNativeTechnician = false } = {}) {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [userMeta, setUserMeta] = useState({ userName: '', fullName: '', userType: '' });

  const allowedKey = allowedRoles.map((r) => r.toLowerCase()).join('|');

  useEffect(() => {
    let isMounted = true;

    const verify = async () => {
      const isNative = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
      if (restoreNativeTechnician && isNative && !sessionStorage.getItem('Token')) {
        const savedToken = localStorage.getItem('Token');
        if (savedToken) {
          sessionStorage.setItem('Token', savedToken);
          sessionStorage.setItem('UserID', localStorage.getItem('UserID') || '');
          sessionStorage.setItem('UserName', localStorage.getItem('UserName') || '');
          sessionStorage.setItem('FullName', localStorage.getItem('FullName') || '');
        }
      }

      const token = sessionStorage.getItem('Token');
      if (!token) {
        sessionStorage.clear();
        if (isMounted) navigate('/login', { replace: true });
        return;
      }

      try {
        const res = await axiosInstance.get(ENDPOINTS.VERIFY_SESSION);
        if (!res.data?.Success || !res.data?.authenticated) {
          throw new Error('Invalid session');
        }

        const serverRole = String(res.data.UserType || '').trim();
        const serverRoleLower = serverRole.toLowerCase();
        const allowedList = allowedKey.split('|');

        if (!allowedList.includes(serverRoleLower)) {
          if (isMounted) navigate('/login', { replace: true });
          return;
        }

        // Sync client display metadata from server-verified identity
        sessionStorage.setItem('UserID', String(res.data.UserID || ''));
        sessionStorage.setItem('UserName', res.data.UserName || '');
        sessionStorage.setItem('FullName', res.data.FullName || res.data.UserName || '');
        sessionStorage.setItem('UserType', serverRole);

        if (isMounted) {
          setUserMeta({
            userName: res.data.UserName || '',
            fullName: res.data.FullName || res.data.UserName || '',
            userType: serverRole,
          });
          setIsAuthorized(true);
        }
      } catch (err) {
        sessionStorage.clear();
        if (isNative) {
          localStorage.removeItem('Token');
          localStorage.removeItem('UserType');
        }
        if (isMounted) navigate('/login', { replace: true });
      }
    };

    verify();
    return () => {
      isMounted = false;
    };
  }, [navigate, allowedKey, restoreNativeTechnician]);

  return { isAuthorized, userMeta };
}

export function clearAuthSession() {
  sessionStorage.clear();
  localStorage.removeItem('Token');
  localStorage.removeItem('UserType');
  localStorage.removeItem('UserID');
  localStorage.removeItem('UserName');
  localStorage.removeItem('FullName');
}
