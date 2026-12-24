import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { adminLogin, isAuthenticated } from '../api/adminApi';
import { extractErrorMessage } from '../api/apiClient';
import { Button } from '../components/Button';
import { ErrorMessage } from '../components/ErrorMessage';
import { Shield, Lock, User, Eye, EyeOff, ArrowLeft, KeyRound } from 'lucide-react';
import { sound } from '../utils/sounds';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    document.title = 'Staff Login — CampusFind';
    if (isAuthenticated()) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter both username and password.');
      return;
    }

    setIsLoading(true);
    try {
      await adminLogin(username.trim(), password);
      sound.check();
      const destination = location.state?.from?.pathname || '/admin/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      sound.error();
      if (err.response?.status === 401) {
        setError('Invalid username or password.');
      } else {
        setError(extractErrorMessage(err, 'Unable to sign in. Please try again.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="admin-login-layout animate-fade-in-up">
      <div className="form-nav-row">
        <Link to="/" className="back-link-btn">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </Link>
      </div>

      <div className="admin-login-card">
        <div className="login-header">
          <div className="login-crest icon-pop" aria-hidden="true">
            <KeyRound size={24} />
          </div>
          <span className="kicker" style={{ display: 'flex', justifyContent: 'center' }}>
            STAFF ONLY
          </span>
          <h1 className="login-title">Staff Casebook</h1>
          <p className="login-subtitle">Sign in to review and resolve cases.</p>
        </div>

        <ErrorMessage title="Sign-in failed" message={error} onDismiss={() => setError('')} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group" style={{ marginBottom: '1.1rem' }}>
            <label htmlFor="admin-username" className="form-label">Username</label>
            <div className="input-with-icon-wrapper">
              <User size={17} className="input-leading-icon" aria-hidden="true" />
              <input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="form-control input-with-icon"
                disabled={isLoading}
                required
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '1.4rem' }}>
            <label htmlFor="admin-password" className="form-label">Password</label>
            <div className="input-with-icon-wrapper">
              <Lock size={17} className="input-leading-icon" aria-hidden="true" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="form-control input-with-icon"
                disabled={isLoading}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="password-toggle-btn"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isLoading}
            loadingText="Signing in..."
            icon={Shield}
            className="btn-lg btn-magnetic"
          >
            Sign In
          </Button>
        </form>

        <div className="login-security-note">
          <Lock size={12} aria-hidden="true" />
          <span>Rate-limited &middot; 8h session</span>
        </div>
      </div>
    </div>
  );
}
