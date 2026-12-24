import React, { useEffect, useState, useCallback } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getAdminToken, removeAdminToken, isTokenExpired, verifyAdminSession } from '../api/adminApi';
import { LoadingState } from './LoadingState';
import { ErrorMessage } from './ErrorMessage';
import { Button } from './Button';
import { RefreshCw, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * ProtectedRoute component for guarding administrative routes.
 * Fails closed: validates token presence, client expiry, and server session endpoint.
 */
export function ProtectedRoute({ children }) {
  const [authState, setAuthState] = useState('checking'); // checking | authenticated | unauthenticated | error
  const [errorMsg, setErrorMsg] = useState('');
  const location = useLocation();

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
      if (err.response && err.response.status === 401) {
        removeAdminToken();
        setAuthState('unauthenticated');
      } else {
        // Fail closed on network/server errors instead of granting blind access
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
            <Link to="/admin/login" className="btn btn-secondary">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Return to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
