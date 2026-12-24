import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ScrollText,
  FileSearch,
  PackagePlus,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Building2,
} from 'lucide-react';
import { sound } from '../utils/sounds';

const LOST_RULES = [
  'Users must provide accurate and complete details about the lost item, including its description, approximate location, date, and time of loss.',
  'Submission of false, duplicate, misleading, or incomplete requests is strictly prohibited.',
  'Users must avoid sharing sensitive personal information or confidential details in their submissions.',
  'The administration will make every reasonable effort to locate the reported item and facilitate its return to the rightful owner. However, successful recovery cannot be guaranteed.',
  'Appropriate proof of ownership may be required before any recovered item is handed over.',
];

const FOUND_RULES = [
  'Users must provide a genuine and accurate description of the found item, including the approximate date, time, and location where it was found.',
  'Submission of false or misleading reports is strictly prohibited.',
  "Every item reported through the portal must be physically submitted to the Students' Union Administration Room within 2 hours of submitting the report for verification and safekeeping.",
  'The administration will make reasonable efforts to verify ownership and facilitate the return of found items to their rightful owners.',
  'Any misuse of the portal, fraudulent ownership claims, impersonation, or deliberate submission of false information will be treated as serious misconduct and may result in disciplinary proceedings, appropriate penalties, and further action by the college authorities in accordance with institutional regulations.',
];

export function RulesPage() {
  useEffect(() => {
    document.title = 'Rules & Guidelines — CampusFind';
  }, []);

  return (
    <div className="rules-page-container animate-fade-in">
      <div className="form-nav-row">
        <Link to="/" onClick={() => sound.tick()} className="back-link-btn">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back</span>
        </Link>
        <span className="status-badge status-review">
          <ShieldCheck size={12} aria-hidden="true" />
          <span>Official Regulations</span>
        </span>
      </div>

      {/* Header */}
      <header className="rules-hero-card">
        <div className="rules-hero-top">
          <span className="kicker">
            <ScrollText size={13} aria-hidden="true" />
            <span>CAMPUS LOST &amp; FOUND REGULATIONS</span>
          </span>
        </div>
        <h1 className="rules-title">Rules &amp; Guidelines</h1>
        <p className="rules-intro">
          Please read the following rules and guidelines carefully before using the Campus Lost &amp; Found Portal. All users are expected to comply with these regulations to ensure a fair, transparent, and responsible lost-and-found process.
        </p>

        {/* Key highlight strip */}
        <div className="rules-highlight-strip">
          <div className="rules-highlight-item">
            <Clock size={17} aria-hidden="true" />
            <span><strong>2-Hour Handover:</strong> Submit found items to the Students&rsquo; Union Administration Room.</span>
          </div>
          <div className="rules-highlight-item">
            <ShieldCheck size={17} aria-hidden="true" />
            <span><strong>Email OTP Required:</strong> Verify your email before submitting any report.</span>
          </div>
        </div>
      </header>

      {/* Two Dossier Rule Cards */}
      <div className="rules-sections-grid">
        {/* Section 1: Requesting a Lost Item */}
        <section className="rules-dossier-card rules-dossier-lost" aria-labelledby="rules-lost-heading">
          <div className="rules-dossier-header">
            <div className="case-action-icon icon-brass" aria-hidden="true">
              <FileSearch size={22} />
            </div>
            <div>
              <span className="kicker">SECTION 01</span>
              <h2 id="rules-lost-heading" className="rules-section-title">
                1. Requesting a Lost Item
              </h2>
            </div>
          </div>

          <ol className="rules-numbered-list">
            {LOST_RULES.map((rule, index) => (
              <li key={rule} className="rules-list-item">
                <span className="rules-num rules-num-brass" aria-hidden="true">{index + 1}</span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 2: Reporting a Found Item */}
        <section className="rules-dossier-card rules-dossier-found" aria-labelledby="rules-found-heading">
          <div className="rules-dossier-header">
            <div className="case-action-icon icon-forest" aria-hidden="true">
              <PackagePlus size={22} />
            </div>
            <div>
              <span className="kicker kicker-forest">SECTION 02</span>
              <h2 id="rules-found-heading" className="rules-section-title">
                2. Reporting a Found Item
              </h2>
            </div>
          </div>

          <ol className="rules-numbered-list">
            {FOUND_RULES.map((rule, index) => {
              const isHandover = index === 2;
              const isMisconduct = index === 4;
              return (
                <li
                  key={rule}
                  className={`rules-list-item ${isHandover ? 'rules-item-callout' : ''} ${isMisconduct ? 'rules-item-warning' : ''}`}
                >
                  <span
                    className={`rules-num ${isMisconduct ? 'rules-num-danger' : 'rules-num-forest'}`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span>
                    {isHandover && (
                      <strong className="rules-inline-tag rules-tag-forest">
                        <Building2 size={12} aria-hidden="true" />
                        <span>2-Hour Requirement</span>
                      </strong>
                    )}
                    {isMisconduct && (
                      <strong className="rules-inline-tag rules-tag-danger">
                        <AlertTriangle size={12} aria-hidden="true" />
                        <span>Serious Misconduct</span>
                      </strong>
                    )}
                    {rule}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* Action Footer */}
      <div className="rules-cta-bar">
        <p className="rules-cta-text">
          By submitting a lost or found report, you confirm that you have read and agree to follow these guidelines.
        </p>
        <div className="rules-cta-buttons">
          <Link to="/report-lost" onClick={() => sound.tick()} className="btn btn-brass btn-magnetic">
            <FileSearch size={17} aria-hidden="true" />
            <span>I Lost Something</span>
            <ArrowRight size={16} className="arrow-glide" aria-hidden="true" />
          </Link>
          <Link to="/report-found" onClick={() => sound.tick()} className="btn btn-primary btn-magnetic">
            <PackagePlus size={17} aria-hidden="true" />
            <span>I Found Something</span>
            <ArrowRight size={16} className="arrow-glide" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
