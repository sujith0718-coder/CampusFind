import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSearch,
  PackagePlus,
  ShieldCheck,
  ArrowRight,
  Lock,
  UserCheck,
  Trash2,
  ClipboardList,
  CheckCircle2,
  ChevronDown,
  EyeOff,
  Building2,
} from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import { SpotlightLink } from '../components/SpotlightCard';
import { sound } from '../utils/sounds';

const STAGES = [
  {
    id: 'file',
    label: '1. File',
    tag: 'SEALED CASE',
    title: 'Private submission',
    desc: 'Submit details & photo. You get a ref code instantly.',
    pill: 'Hidden from public',
    tone: 'submitted',
    icon: ClipboardList,
    code: 'CF-L-26····',
  },
  {
    id: 'match',
    label: '2. Match',
    tag: 'STAFF REVIEW',
    title: 'Human cross-check',
    desc: 'Campus staff compare dossiers side by side in private.',
    pill: 'Verified by hand',
    tone: 'review',
    icon: UserCheck,
    code: 'STAFF ONLY',
  },
  {
    id: 'purge',
    label: '3. Purge',
    tag: 'RESOLVED',
    title: 'Returned & wiped',
    desc: 'Records and photos are deleted. Only a count remains.',
    pill: 'Zero PII kept',
    tone: 'handover',
    icon: Trash2,
    code: 'PURGED',
  },
];

const FAQS = [
  {
    q: 'Why is there no public lost-item list?',
    a: 'So no one can copy details and falsely claim your item. Only verified staff view reports.',
  },
  {
    q: 'Where do I hand over a found item?',
    a: 'Bring it to the Campus Administration Office (Room 102) with your reference number.',
  },
  {
    q: 'Is recovery guaranteed?',
    a: 'No — recovery depends on someone turning the item in. Staff contact you only on a match.',
  },
  {
    q: 'What happens to my data after return?',
    a: 'Personal details and photos are deleted permanently. Only an anonymous audit count is kept.',
  },
];

export function LandingPage() {
  const [activeStage, setActiveStage] = useState(0);
  const [stagePaused, setStagePaused] = useState(false);
  const [actionsRef, actionsVisible] = useReveal();
  const [stepsRef, stepsVisible] = useReveal();
  const [charterRef, charterVisible] = useReveal();
  const [faqRef, faqVisible] = useReveal();

  useEffect(() => {
    document.title = 'CampusFind — Confidential Campus Casebook';
  }, []);

  // Gentle auto-cycle on hero preview (pauses on hover/click or reduced motion)
  useEffect(() => {
    if (stagePaused) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % STAGES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [stagePaused]);

  const stage = STAGES[activeStage];
  const StageIcon = stage.icon;

  return (
    <div className="landing-wrapper animate-fade-in">
      {/* HERO */}
      <section className="hero-section" aria-labelledby="hero-title">
        <div className="hero-content">
          <span className="hero-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            <span>Private Campus Lost &amp; Found</span>
          </span>

          <h1 id="hero-title" className="hero-title">
            Every lost item is a case.{' '}
            <em>Every return is a resolution.</em>
          </h1>

          <p className="hero-lede">
            Report a lost item or log one you found. Staff match cases privately — no public boards, no exposed details.
          </p>

          <div className="hero-cta-row">
            <Link to="/report-lost" onClick={() => sound.tick()} className="btn btn-brass btn-lg btn-magnetic">
              <FileSearch size={18} aria-hidden="true" />
              <span>I Lost Something</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </Link>
            <Link to="/report-found" onClick={() => sound.tick()} className="btn btn-primary btn-lg btn-magnetic">
              <PackagePlus size={18} aria-hidden="true" />
              <span>I Found Something</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </Link>
          </div>

          <div className="hero-trust-strip" aria-label="Privacy guarantees">
            <span className="trust-item"><EyeOff size={15} aria-hidden="true" /><span>No public listings</span></span>
            <span className="trust-item"><UserCheck size={15} aria-hidden="true" /><span>Email OTP verified</span></span>
            <Link to="/rules" onClick={() => sound.tick()} className="trust-item trust-link">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Read Rules &amp; Guidelines</span>
            </Link>
          </div>
        </div>

        {/* INTERACTIVE CASEBOOK STAGE PREVIEW */}
        <div
          className="dossier-stack"
          onMouseEnter={() => setStagePaused(true)}
          onMouseLeave={() => setStagePaused(false)}
        >
          <div className="hero-folio hero-folio-interactive">
            <div className="folio-header">
              <span className="folio-title">HOW A CASE MOVES</span>
              <span className="folio-stamp">Interactive</span>
            </div>

            <div className="stage-switcher" role="tablist" aria-label="Preview case stages">
              <span
                className="stage-thumb"
                style={{ transform: `translateX(${activeStage * 100}%)` }}
                aria-hidden="true"
              />
              {STAGES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeStage === idx}
                  className={`stage-tab ${activeStage === idx ? 'is-active' : ''}`}
                  onClick={() => {
                    sound.tick();
                    setStagePaused(true);
                    setActiveStage(idx);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div key={stage.id} className="stage-panel animate-stage-swap" role="tabpanel">
              <div className="stage-panel-top">
                <div className={`case-action-icon ${stage.tone === 'submitted' ? 'icon-brass' : 'icon-forest'}`} aria-hidden="true">
                  <StageIcon size={22} />
                </div>
                <span className="ref-chip">{stage.code}</span>
              </div>

              <span className="kicker" style={{ marginTop: '0.2rem' }}>{stage.tag}</span>
              <div className="stage-panel-title">{stage.title}</div>
              <p className="stage-panel-desc">{stage.desc}</p>

              <div className="stage-progress-dots" aria-hidden="true">
                {STAGES.map((item, idx) => (
                  <span
                    key={item.id}
                    className={`stage-line ${idx <= activeStage ? 'is-filled' : ''}`}
                  />
                ))}
              </div>

              <div className="stage-panel-foot">
                <span className={`status-badge status-${stage.tone}`}>
                  <span className="badge-dot" />
                  <span>{stage.pill}</span>
                </span>
                <span className="stage-step-counter font-mono">0{activeStage + 1} / 03</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DUAL ACTIONS */}
      <section
        ref={actionsRef}
        className={`reveal ${actionsVisible ? 'is-visible' : ''}`}
        aria-labelledby="actions-heading"
      >
        <div className="section-head section-head-centered">
          <span className="kicker">START NOW</span>
          <h2 id="actions-heading" className="section-title">What brings you here?</h2>
        </div>

        <div className="dual-action-grid">
          <SpotlightLink
            to="/report-lost"
            onClick={() => sound.tick()}
            className="case-action-card case-action-lost interactive-card"
          >
            <div>
              <div className="case-action-top">
                <span className="kicker">DOSSIER 01</span>
                <div className="case-action-icon icon-brass icon-pop" aria-hidden="true">
                  <FileSearch size={23} />
                </div>
              </div>
              <h3 className="case-action-title">I Lost Something</h3>
              <p className="case-action-desc">
                Share item details &amp; location. Get a private case code in under 2 minutes.
              </p>
            </div>
            <span className="btn btn-brass btn-full">
              <span>File Lost Report</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </span>
          </SpotlightLink>

          <SpotlightLink
            to="/report-found"
            onClick={() => sound.tick()}
            className="case-action-card case-action-found interactive-card"
          >
            <div>
              <div className="case-action-top">
                <span className="kicker kicker-forest">DOSSIER 02</span>
                <div className="case-action-icon icon-forest icon-pop" aria-hidden="true">
                  <PackagePlus size={23} />
                </div>
              </div>
              <h3 className="case-action-title">I Found Something</h3>
              <p className="case-action-desc">
                Snap a photo, log the spot, and submit it to the Students&rsquo; Union Admin Room within 2 hours.
              </p>
            </div>
            <span className="btn btn-primary btn-full">
              <span>Register Found Item</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </span>
          </SpotlightLink>
        </div>
      </section>

      {/* 3 COMPACT STEPS */}
      <section
        ref={stepsRef}
        className={`reveal ${stepsVisible ? 'is-visible' : ''}`}
        aria-labelledby="how-heading"
      >
        <div className="section-head section-head-centered">
          <span className="kicker kicker-forest">HOW IT WORKS</span>
          <h2 id="how-heading" className="section-title">Simple. Private. Verified.</h2>
        </div>

        <div className="steps-grid">
          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">01</span>
              <div className="case-action-icon icon-brass icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <ClipboardList size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Log a sealed case</h3>
            <p className="step-card-text">Receive a unique reference code right after submitting.</p>
          </article>

          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">02</span>
              <div className="case-action-icon icon-forest icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <UserCheck size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Staff verify in private</h3>
            <p className="step-card-text">Authorized admins cross-check reports and photos by hand.</p>
          </article>

          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">03</span>
              <div className="case-action-icon icon-olive icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <CheckCircle2 size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Return &amp; purge</h3>
            <p className="step-card-text">Personal data and photos are wiped once the case closes.</p>
          </article>
        </div>
      </section>

      {/* COMPACT PRIVACY CHARTER */}
      <section
        ref={charterRef}
        className={`charter-panel reveal ${charterVisible ? 'is-visible' : ''}`}
        aria-labelledby="charter-title"
      >
        <div>
          <span className="charter-kicker">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>PRIVACY FIRST</span>
          </span>
          <h2 id="charter-title" className="charter-title">
            Your belongings never sit on a public feed.
          </h2>
          <p className="charter-lead" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Building2 size={16} aria-hidden="true" />
            <span>Handover: Students&rsquo; Union Administration Room (within 2 hours)</span>
          </p>
          <div style={{ marginTop: '1rem' }}>
            <Link to="/rules" onClick={() => sound.tick()} className="btn btn-secondary btn-sm">
              <span>Read Rules &amp; Guidelines</span>
              <ArrowRight size={15} className="arrow-glide" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <ul className="charter-list">
          <li><EyeOff size={17} aria-hidden="true" /><span><strong>Zero public catalogue</strong> — nothing searchable online</span></li>
          <li><Lock size={17} aria-hidden="true" /><span><strong>Protected photos</strong> — visible to signed-in staff only</span></li>
          <li><Trash2 size={17} aria-hidden="true" /><span><strong>Auto-purge on match</strong> — minimal audit count kept</span></li>
        </ul>
      </section>

      {/* COMPACT FAQ */}
      <section
        ref={faqRef}
        className={`reveal ${faqVisible ? 'is-visible' : ''}`}
        aria-labelledby="faq-heading"
      >
        <div className="section-head">
          <span className="kicker kicker-forest">QUICK ANSWERS</span>
          <h2 id="faq-heading" className="section-title">FAQ</h2>
        </div>

        <div className="faq-list">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="faq-item"
              onToggle={(e) => {
                if (e.currentTarget.open) sound.tick();
              }}
            >
              <summary className="faq-question">
                <span>{item.q}</span>
                <ChevronDown size={18} className="faq-chevron" aria-hidden="true" />
              </summary>
              <div className="faq-answer-wrap">
                <div className="faq-answer">{item.a}</div>
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
