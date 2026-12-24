import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSearch,
  PackagePlus,
  ShieldCheck,
  ArrowRight,
  ClipboardList,
  CheckCircle2,
  ChevronDown,
  Building2,
  MailCheck,
  Clock,
} from 'lucide-react';
import { useReveal } from '../hooks/useReveal';
import { SpotlightLink } from '../components/SpotlightCard';

const STAGES = [
  {
    id: 'report',
    label: '1. Report',
    tag: 'SUBMISSION',
    title: 'Submit item details',
    desc: 'Verify your email with an OTP, share details, and get a reference code.',
    pill: 'OTP Verified',
    tone: 'submitted',
    icon: ClipboardList,
    code: 'CF-L-26····',
  },
  {
    id: 'handover',
    label: '2. Handover',
    tag: 'SAFEKEEPING',
    title: 'Bring found items in',
    desc: "Found items must be submitted to the Students' Union Administration Room within 2 hours.",
    pill: 'Within 2 Hours',
    tone: 'review',
    icon: Building2,
    code: 'UNION ROOM',
  },
  {
    id: 'return',
    label: '3. Return',
    tag: 'RESOLUTION',
    title: 'Verified handover',
    desc: 'Recovered items are returned to their rightful owners upon proof of ownership.',
    pill: 'ID Verified',
    tone: 'handover',
    icon: CheckCircle2,
    code: 'RETURNED',
  },
];

const FAQS = [
  {
    q: 'Where do I submit a found item?',
    a: "Every found item reported on the portal must be physically submitted to the Students' Union Administration Room within 2 hours.",
  },
  {
    q: 'Why is email OTP verification required?',
    a: 'Email verification helps prevent false, duplicate, and misleading submissions.',
  },
  {
    q: 'Is recovery guaranteed?',
    a: 'No — recovery depends on whether the item is found and turned in. You will be contacted if your item is located.',
  },
  {
    q: 'What do I need to collect a recovered item?',
    a: 'Keep your reference number and be prepared to show appropriate proof of ownership.',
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
    document.title = 'CampusFind — Campus Lost & Found Portal';
  }, []);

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
            <span>Campus Lost &amp; Found Portal</span>
          </span>

          <h1 id="hero-title" className="hero-title">
            Every lost item is a case.{' '}
            <em>Every return is a resolution.</em>
          </h1>

          <p className="hero-lede">
            Report a lost item or log one you found. Provide accurate details and receive a reference code for your submission.
          </p>

          <div className="hero-cta-row">
            <Link to="/report-lost" className="btn btn-brass btn-lg btn-magnetic">
              <FileSearch size={18} aria-hidden="true" />
              <span>I Lost Something</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </Link>
            <Link to="/report-found" className="btn btn-primary btn-lg btn-magnetic">
              <PackagePlus size={18} aria-hidden="true" />
              <span>I Found Something</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </Link>
          </div>

          <div className="hero-trust-strip" aria-label="Portal highlights">
            <span className="trust-item"><MailCheck size={15} aria-hidden="true" /><span>Email OTP verified</span></span>
            <span className="trust-item"><Clock size={15} aria-hidden="true" /><span>2-hour handover rule</span></span>
            <Link to="/rules" className="trust-item trust-link">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Read Rules &amp; Guidelines</span>
            </Link>
          </div>
        </div>

        {/* INTERACTIVE STAGE PREVIEW */}
        <div
          className="dossier-stack"
          onMouseEnter={() => setStagePaused(true)}
          onMouseLeave={() => setStagePaused(false)}
        >
          <div className="hero-folio hero-folio-interactive">
            <div className="folio-header">
              <span className="folio-title">HOW IT WORKS</span>
              <span className="folio-stamp">Overview</span>
            </div>

            <div className="stage-switcher" role="tablist" aria-label="Preview process stages">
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
                Share item details &amp; location and receive a reference code in under 2 minutes.
              </p>
            </div>
            <span className="btn btn-brass btn-full">
              <span>File Lost Report</span>
              <ArrowRight size={17} className="arrow-glide" aria-hidden="true" />
            </span>
          </SpotlightLink>

          <SpotlightLink
            to="/report-found"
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
                Log the item and submit it to the Students&rsquo; Union Administration Room within 2 hours.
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
          <span className="kicker kicker-forest">PROCESS</span>
          <h2 id="how-heading" className="section-title">Simple. Fair. Transparent.</h2>
        </div>

        <div className="steps-grid">
          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">01</span>
              <div className="case-action-icon icon-brass icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <ClipboardList size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Submit a report</h3>
            <p className="step-card-text">Verify your email and receive a unique reference code.</p>
          </article>

          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">02</span>
              <div className="case-action-icon icon-forest icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <Building2 size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Physical handover</h3>
            <p className="step-card-text">Submit found items to the Students&rsquo; Union Room within 2 hours.</p>
          </article>

          <article className="step-card interactive-card">
            <div className="step-card-header">
              <span className="step-num-mono">03</span>
              <div className="case-action-icon icon-olive icon-pop" style={{ width: 38, height: 38, borderRadius: 10 }} aria-hidden="true">
                <CheckCircle2 size={18} />
              </div>
            </div>
            <h3 className="step-card-title">Proof &amp; return</h3>
            <p className="step-card-text">Items are returned to their rightful owners after verification.</p>
          </article>
        </div>
      </section>

      {/* GUIDELINES CALLOUT */}
      <section
        ref={charterRef}
        className={`charter-panel reveal ${charterVisible ? 'is-visible' : ''}`}
        aria-labelledby="charter-title"
      >
        <div>
          <span className="charter-kicker">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>RULES &amp; GUIDELINES</span>
          </span>
          <h2 id="charter-title" className="charter-title">
            Read the guidelines before submitting a report.
          </h2>
          <p className="charter-lead" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Building2 size={16} aria-hidden="true" />
            <span>Students&rsquo; Union Administration Room</span>
          </p>
          <div style={{ marginTop: '1rem' }}>
            <Link to="/rules" className="btn btn-secondary btn-sm">
              <span>Read Rules &amp; Guidelines</span>
              <ArrowRight size={15} className="arrow-glide" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <ul className="charter-list">
          <li><MailCheck size={17} aria-hidden="true" /><span><strong>Accurate details</strong> — false or duplicate reports are prohibited</span></li>
          <li><Clock size={17} aria-hidden="true" /><span><strong>2-hour rule</strong> — submit found items for safekeeping promptly</span></li>
          <li><ShieldCheck size={17} aria-hidden="true" /><span><strong>Ownership proof</strong> — required before handing over any item</span></li>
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
            <details key={item.q} className="faq-item">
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
