import React, { useEffect, useState, useCallback } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  getAdminToken,
  removeAdminToken,
  isTokenExpired,
  verifyAdminSession,
  getActiveLostReports,
} from '../api/adminApi';
import { LoadingState } from './LoadingState';
import { ErrorMessage } from './ErrorMessage';
import { Button } from './Button';
import { RefreshCw, ArrowLeft } from 'lucide-react';

/**
 * ProtectedRoute component for guarding administrative routes.
 * Fails closed: validates token presence, client expiry, and server session endpoint.
 * Falls back to GET /api/admin/lost-reports?limit=1 ONLY if /session returns 404 (older backend).
 */
export function ProtectedRoute({ children }) {
  const [authState, setAuthState] = useState('checking'); // checking | authenticated | unauthenticated | error
  const [errorMsg, setErrorMsg] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const verifyAuth = useCallback(async () => {
    setAuthState('checking');
    setErrorMsg('');

    const token = getAdminToken();
    if (!token || isTokenExpired(token)) {
      removeAdminToken();
      setAuthState('unauthenticated');
      return;
    }

    try {
      await verifyAdminSession();
      setAuthState('authenticated');
    } catch (err) {
      // Staggered-deploy / older-backend fallback: if /session does not exist (404),
      // still verify the token securely against a protected endpoint (never fail open).
      if (err.response && err.response.status === 404) {
        try {
          await getActiveLostReports({ limit: 1 });
          setAuthState('authenticated');
          return;
        } catch (fallbackErr) {
          if (fallbackErr.response && fallbackErr.response.status === 401) {
            removeAdminToken();
            setAuthState('unauthenticated');
            return;
          }
          setErrorMsg(
            fallbackErr.response?.data?.message ||
            'Unable to verify your session with the backend server. Please check your connection and retry.'
          );
          setAuthState('error');
          return;
        }
      }

      if (err.response && err.response.status === 401) {
        removeAdminToken();
        setAuthState('unauthenticated');
      } else {
        setErrorMsg(
          err.response?.data?.message ||
          'Unable to verify your session with the server. Please check your connection and retry.'
        );
        setAuthState('error');
      }
    }
  }, []);

  useEffect(() => {
    verifyAuth();
  }, [verifyAuth]);

  const handleReturnToLogin = () => {
    // Clear stale token first so AdminLoginPage does not bounce straight back to /admin/dashboard
    removeAdminToken();
    navigate('/admin/login', { replace: true });
  };

  if (authState === 'checking') {
    return <LoadingState message="Verifying authorized staff session..." />;
  }

  if (authState === 'unauthenticated') {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (authState === 'error') {
    return (
      <div className="form-page-container" style={{ maxWidth: 520, margin: '2rem auto' }}>
        <div className="card">
          <ErrorMessage title="Session verification failed" message={errorMsg} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
            <Button variant="primary" icon={RefreshCw} onClick={verifyAuth}>
              Retry Verification
            </Button>
            <Button variant="secondary" icon={ArrowLeft} onClick={handleReturnToLogin}>
              Return to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
