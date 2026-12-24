import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, UserCheck, Trash2 } from 'lucide-react';

export function Footer() {
  return (
    <footer className="site-footer" role="contentinfo">
      <div className="footer-inner">
        <div className="footer-grid">
          <div>
            <div className="footer-brand-row">
              <div className="brand-crest" aria-hidden="true" style={{ width: 32, height: 32, borderRadius: 8 }}>
                <ShieldCheck size={17} />
              </div>
              <span className="footer-brand-name">CampusFind</span>
            </div>
            <p className="footer-tagline">
              Every lost item is a case. Every return is a resolution. A confidential, staff-administered campus lost-and-found casebook built to protect student privacy.
            </p>
          </div>

          <div>
            <h2 className="footer-col-title">Student Services</h2>
            <ul className="footer-links">
              <li><Link to="/">Portal Overview</Link></li>
              <li><Link to="/report-lost">File a Lost Item Report</Link></li>
              <li><Link to="/report-found">Register a Found Item</Link></li>
              <li><Link to="/admin/login">Staff Casebook Login</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="footer-col-title">Privacy Guarantees</h2>
            <ul className="footer-guarantees">
              <li>
                <Lock size={14} aria-hidden="true" />
                <span>No public lost or found catalogues</span>
              </li>
              <li>
                <UserCheck size={14} aria-hidden="true" />
                <span>Manual verification by campus staff</span>
              </li>
              <li>
                <Trash2 size={14} aria-hidden="true" />
                <span>Personal records purged on resolution</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} CampusFind Campus Casebook. Built for privacy-first recovery.</span>
          <span>No personal student data is publicly exposed.</span>
        </div>
      </div>
    </footer>
  );
}
