# CampusFind — Product Research & Design Rationale

**Date:** December 24, 2026  
**Branch:** `feat/casebook-product-transformation`

This document separates **researched external findings** (gathered from web search summaries during this project) from **CampusFind-specific design recommendations** and **honest scope notes**.

> **Transparency Note:** Direct live-site clicking/account sign-ins into commercial SaaS products (Boomerang, ChargerBack, Troov, MissingX) were not performed. Research findings below are sourced from publicly indexed product pages, UX case studies, and design system documentation returned via web search.

---

## 1. Researched Market & Platform Findings

### Lost-and-Found Platforms
| Platform | Observed Strengths (Researched) | Workflow Pattern | Relevance to CampusFind |
| :--- | :--- | :--- | :--- |
| **Boomerang** | Structured intake (often via QR codes), background matching, checkpoint tracking ("KeepSafe"), self-service claim/shipping flow | Public intake → automated matching → self-service pickup/shipping | **Adopt:** Low-friction intake & clear status checkpoints. **Skip:** Automated shipping/payments and automated item release (incompatible with campus privacy-first manual workflow). |
| **ChargerBack** | Enterprise multi-location inventory, chain-of-custody logging, PII protection, deep audit trails | Standardized logging → inventory tracking → audited return | **Adopt:** Reference numbers, structured status states, staff notes, and audit logging. |
| **Troov** | Predefined structured intake forms across categories | Categorized reporting → structured matching | **Adopt:** Constrained category allowlist shared between frontend and backend. |
| **MissingX** | High-volume property routing and asset tracking | Structured tracking across transit locations | **Adopt:** Location filtering & sorting for multi-building campuses. |

### University Privacy & Fraud-Prevention Findings
- **Asymmetric information prevents fraud:** Do not expose serial numbers, unique scratches, lock-screen details, stickers, or uncropped photos publicly. Require claimants to provide distinguishing details known only to the owner.
- **Role-based separation:** Public submitters should only file reports and view confirmation receipts; contact logs, finder details, and evidence photos belong strictly behind authenticated staff access.
- **Data minimization & retention limits:** Retaining personal records indefinitely creates unnecessary privacy liability (e.g., FERPA/GDPR-aligned risk). Purge or archive PII once a case closes.
- **Empathetic tone under stress:** Students losing phones, wallets, or ID cards are often stressed or rushing between classes; clear expectations and reassuring step-by-step confirmation reduce repeat anxiety and duplicate submissions.

### Design System & Dashboard Findings
- **GOV.UK Design System (Forms & Accessibility):**
  - Validate on submit rather than aggressively on every keystroke/blur.
  - Preserve entered form values after validation or network errors.
  - Prepend `Error: ` to the document `<title>` when validation fails so screen readers announce it immediately.
  - Provide a focusable **Error Summary** (`tabindex="-1"`, `role="alert"`) with anchor links directly to each invalid input (`href="#fieldId"`).
  - Associate inline error messages with inputs via `aria-describedby` and `aria-invalid="true"`.
  - Use a clear **Confirmation Panel** with a unique reference number and concrete next steps; move focus to the main heading on load.
- **Stripe & Linear (Admin Workspace UX):**
  - High-clarity dense tables separated by clean hairline borders and typography rather than heavy box clutter.
  - Stacked primary + secondary metadata cells (e.g., item name + category; student name + monospace roll number).
  - Semantic status pills with **dot + text label** (never color alone) and restrained background tints.
  - Faceted filter bars above tables (search, category, status, date range, location, sort).
  - Context-aware empty states explaining *why* a list is empty and offering a direct reset/recovery action.

---

## 2. CampusFind Design Decisions (Our Recommendations)

### Why the "Modern Detective / Casebook" Identity
- **Concept:** *"Every lost item is a case. Every return is a resolution."*
- Unlike generic blue-and-indigo student SaaS templates, a **warm archival paper, forest green, deep pine, olive, and restrained brass** palette makes CampusFind feel institutional, calm, trustworthy, and tailored to a leading engineering college.
- Typography pairs **Newsreader** (editorial serif for calm authority), **Plus Jakarta Sans** (clean UI readability), and **JetBrains Mono** (reference numbers like `CF-L-26A1B2`, timestamps, and audit digests).
- **Deliberate restraint:** No dark-mode noir clichés, no cartoon magnifying glasses, no fingerprints, and no police badge graphics.

### Key Adaptations vs. Commercial Platforms
1. **Strict Zero-Public-Catalogue Model:** Even generic item listings are withheld publicly to align with CampusFind's core privacy charter.
2. **Manual Staff Matching Only:** No automatic matching silently releases items or notifies students. Staff inspect dossiers and protected evidence photos side by side before confirming resolution.
3. **Permanent Personal-Data Purge:** Unlike commercial SaaS products that retain historical PII forever for analytics, CampusFind deletes operational records and attached photos after verified resolution and keeps only an anonymized `AuditLog` entry.
4. **Honest Expectations:** Confirmation screens explicitly state that filing a report does not guarantee recovery.

---

## 3. Research Gaps & Future Validation
- Real student usability testing (measuring mobile form completion time and error rates) has not yet been conducted.
- Direct campus office stakeholder interviews (Room 102 hours, official help email, retention policy for unclaimed physical items) are recommended before institutional rollout.

