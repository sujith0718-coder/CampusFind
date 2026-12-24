import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Menu,
  X,
  FileSearch,
  PackagePlus,
  Home,
  ScrollText,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { isSoundEnabled, setSoundEnabled, sound } from '../utils/sounds';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled());
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) {
      sound.tick();
    }
  };

  return (
    <header className="site-header" role="banner">
      <div className="header-inner">
        <Link to="/" className="brand-link" aria-label="CampusFind Home" onClick={() => sound.tick()}>
          <div className="brand-crest" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              <path d="M3 7a2 2 0 0 1 2-2h4.2l2 2.4H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
              <circle cx="12" cy="13.5" r="2.75" />
            </svg>
          </div>
          <div className="brand-title-wrap">
            <span className="brand-title">CampusFind</span>
            <span className="brand-subtitle">Campus Casebook</span>
          </div>
        </Link>

        <nav className="header-nav-desktop" aria-label="Primary Navigation">
          <NavLink
            to="/"
            end
            onClick={() => sound.tick()}
            className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}
          >
            Overview
          </NavLink>
          <NavLink
            to="/report-lost"
            onClick={() => sound.tick()}
            className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}
          >
            Lost
          </NavLink>
          <NavLink
            to="/report-found"
            onClick={() => sound.tick()}
            className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}
          >
            Found
          </NavLink>
          <NavLink
            to="/rules"
            onClick={() => sound.tick()}
            className={({ isActive }) => `header-nav-link ${isActive ? 'is-active' : ''}`}
          >
            Rules
          </NavLink>
        </nav>

        <div className="header-right">
          <button
            type="button"
            className={`sound-toggle-btn ${soundOn ? 'is-on' : ''}`}
            onClick={toggleSound}
            aria-label={soundOn ? 'Mute interface sounds' : 'Enable interface sounds'}
            title={soundOn ? 'Sounds on (click to mute)' : 'Sounds muted (click to enable)'}
          >
            {soundOn ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
          </button>

          <div className="confidential-badge" title="No public listings">
            <span className="live-dot" aria-hidden="true" />
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Private</span>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => {
              sound.tick();
              setMobileOpen((prev) => !prev);
            }}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav id="mobile-nav-drawer" className="mobile-nav-drawer animate-fade-in" aria-label="Mobile Navigation">
          <NavLink to="/" end className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
            <Home size={16} aria-hidden="true" />
            <span>Overview</span>
          </NavLink>
          <NavLink to="/report-lost" className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
            <FileSearch size={16} aria-hidden="true" />
            <span>I Lost Something</span>
          </NavLink>
          <NavLink to="/report-found" className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
            <PackagePlus size={16} aria-hidden="true" />
            <span>I Found Something</span>
          </NavLink>
          <NavLink to="/rules" className={({ isActive }) => `mobile-nav-link ${isActive ? 'is-active' : ''}`}>
            <ScrollText size={16} aria-hidden="true" />
            <span>Rules &amp; Guidelines</span>
          </NavLink>
        </nav>
      )}
    </header>
  );
}
