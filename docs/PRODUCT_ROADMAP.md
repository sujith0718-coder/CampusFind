# CampusFind — Product Roadmap

## Completed in `feat/casebook-product-transformation`
- Modern Detective / Casebook design system (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`, archival paper/forest/brass palette)
- Redesigned public landing page with FAQ, Privacy Charter, and clear dual CTAs
- Upgraded Lost & Found reporting flows with GOV.UK error summaries, client+server image validation, upload progress, and reference numbers (`CF-L-*`, `CF-F-*`)
- Print-ready confirmation page with `sessionStorage` refresh persistence and copyable reference number
- Full Admin Case Management Console (Overview metrics & anonymized activity, Lost/Found/Rejected tabs, filtering/sorting/pagination, Case Detail modal, status workflow, confidential notes, protected evidence image viewer, side-by-side resolution modal with explicit confirmation checkbox)
- Backend hardening (`scrypt` hash support, fail-closed auth, rate limiting, magic-byte validation, Atlas `ReplicaSetWithPrimary` transaction fix, compensating rollback fallback, path-traversal protection, security headers, global JSON error handling)
- Automated backend test suite (`node --test`)

## Near-Term (Before Full Campus Rollout)
1. **Persistent Object Storage (S3 / Cloudflare R2 / Render Persistent Disk):** Eliminate ephemeral disk image loss on Render free-tier restarts.
2. **Switch Production Auth to `ADMIN_PASSWORD_HASH`:** Remove plaintext `ADMIN_PASSWORD` env var on Render after approval.
3. **EXIF Metadata Stripping:** Re-encode uploaded photos server-side (e.g., `sharp`) to strip GPS/camera metadata for extra student privacy.
4. **Live End-to-End Staging Tests:** Provision a dedicated MongoDB Atlas test database (never production!) and run automated Playwright/Cypress E2E tests covering submit → inspect → media → resolve → purge.

## Medium-Term
1. **Multi-Staff Accounts & RBAC:** Individual staff credentials (instead of shared admin account) with auditable per-officer attribution and MFA/SSO.
2. **University SSO (OIDC / Google Workspace):** Optional campus email verification for reporters without creating public profiles.
3. **Status Lookup by Reference + Verification Code:** Private self-service status check using a one-time secret code so students can check whether a case is *Under Review* without exposing any item data.
4. **Automated Retention Policy:** Scheduled job warning staff of unclaimed items older than 30/60 days.
5. **Email Notifications:** Transactional email via SMTP/Resend only upon submission receipt and verified match (with zero sensitive details in subject lines).

