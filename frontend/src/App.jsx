import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { LostReportPage } from './pages/LostReportPage';
import { FoundQueryPage } from './pages/FoundQueryPage';
import { SuccessPage } from './pages/SuccessPage';
import { RulesPage } from './pages/RulesPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ProtectedRoute } from './components/ProtectedRoute';

export function App() {
  const location = useLocation();
  const isDashboard = location.pathname.startsWith('/admin/dashboard');
  const normalizedPath = location.pathname.replace(/\/+$/, '').toLowerCase();
  const hideFooter =
    normalizedPath === '/report-lost' || normalizedPath === '/report-found';

  return (
    <div className="app-container">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Header />
      <main
        id="main-content"
        className={`main-content ${isDashboard ? 'main-content-wide' : ''}`}
        tabIndex={-1}
      >
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/report-lost" element={<LostReportPage />} />
          <Route path="/report-found" element={<FoundQueryPage />} />
          <Route path="/rules" element={<RulesPage />} />
          <Route path="/success" element={<SuccessPage />} />

          {/* Protected Admin Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}

export default App;
