# CampusFind — System Architecture

## 1. High-Level Overview

CampusFind is a privacy-first monorepo consisting of:

- **`frontend/`** — React 18 + Vite 5 + React Router 6 SPA deployed on **Vercel**.
- **`backend/`** — Node.js + Express 4 REST API + Mongoose 8 deployed on **Render**.
- **Database** — MongoDB Atlas (replica set) in production; standalone MongoDB compatible for local development.
- **Media Storage** — Configurable persistent disk directory (`UPLOAD_DIR`, fallback `backend/uploads/`), accessible **exclusively** via authenticated admin proxy route `GET /api/admin/media/:filename`.

```text
Student / Finder Browser ──► Vercel SPA (React/Vite)
                                │
                                ├── Public POST /api/reports/lost (multipart + magic-byte check)
                                ├── Public POST /api/reports/found (multipart + magic-byte check)
                                │
Staff Admin Browser ────────────┼── POST /api/admin/login (rate-limited, scrypt/timingSafeEqual)
                                ├── GET  /api/admin/session (lightweight JWT check)
                                ├── GET  /api/admin/lost-reports (filtered, sorted, paginated)
                                ├── GET  /api/admin/found-queries (filtered, sorted, paginated)
                                ├── GET  /api/admin/media/:filename (Bearer auth blob stream)
                                ├── PATCH /api/admin/{lost-reports|found-queries}/:id (status + notes)
                                ├── POST /api/admin/resolve (transaction or rollback fallback + purge)
                                └── DELETE /api/admin/rejected/:kind/:id (explicit rejected purge)
                                        │
                                        ▼
                            Render Express API ──► MongoDB Atlas (or local MongoDB)
                                        │
                                        ▼
                            UPLOAD_DIR / Private Disk
```

## 2. Data Models

### `LostReport`
- Preserves original API contract fields: `studentName`, `studentRollNumber`, `studentEmail`, `studentPhone`, `itemName`, `itemCategory`, `itemCharacteristics`, `approxLostTime`, `approxLostLocation`, `itemImage`.
- Added fields:
  - `referenceNumber` (unique sparse index, format `CF-L-YYXXXXXX`, generated via `crypto.randomBytes(3)`)
  - `status` (`active` [displayed as Submitted], `under_review`, `potential_match`, `awaiting_verification`, `ready_for_handover`, `resolved`, `rejected`)
  - `internalNotes` (admin-only, max 2000 chars, purged on resolution)
  - `updatedBy` (admin ID)
- Indexes: `{ status: 1, createdAt: -1 }`, `{ itemCategory: 1, createdAt: -1 }`, sparse unique `{ referenceNumber: 1 }`.

### `FoundQuery`
- Preserves original API contract fields: `name`, `rollNumber`, `email`, `phone`, `itemName`, `category`, `characteristics`, `location`, `itemImage` (required), `locationImage` (optional).
- Added fields: `referenceNumber` (`CF-F-YYXXXXXX`), expanded `status` (`pending` [Submitted] + workflow states), `internalNotes`, `updatedBy`.

### `AuditLog` (Strictly Anonymized — Zero PII)
- `timestamp`, `adminId`, `eventType` (`resolved` | `rejected_purged`), `resolvedCategory`, `timeToResolveDays`, `caseRefDigest` (truncated SHA-256 hash of `lostId:foundId`).
- Contains **no** student names, roll numbers, emails, phones, item descriptions, locations, or filenames.

## 3. Resolution Consistency & Atomicity Strategy

The original codebase checked `topology.description.type === 'ReplicaSet'`, which **missed MongoDB Atlas's `'ReplicaSetWithPrimary'`** topology string, silently bypassing transactions on Atlas.

Current behavior (`backend/utils/security.js` -> `supportsTransactions`):
- Checks `['ReplicaSetWithPrimary', 'Sharded', 'ReplicaSet'].includes(topologyType)`.
- **When transactions are supported (Atlas / Replica Set):** Executes status-conditioned `findOneAndDelete` on both records and `AuditLog.save` inside a single ACID MongoDB transaction.
- **When standalone MongoDB is used:** Uses status-conditioned `findOneAndDelete` (preventing duplicate concurrent resolution) with **compensating rollback** (re-inserting deleted snapshot documents if the second delete or `AuditLog` write fails). **Note:** Compensating rollback is best-effort and is *not* true ACID atomicity — use MongoDB Atlas or a replica set in production.
- **Media cleanup:** Executed strictly *after* database resolution succeeds. Failures to unlink files are logged and surfaced honestly in `mediaCleanup.failed` without corrupting the already-committed DB resolution.

## 4. Key Frontend Modules

- `src/index.css` — Complete Modern Detective / Casebook design system tokens, components, tables, modals, print receipt styles, and responsive layouts.
- `src/utils/constants.js` — Shared categories, status labels, client-side validation helpers, and date/reference formatters.
- `src/api/apiClient.js` — Public multipart submission client with upload progress callbacks and unified error extraction.
- `src/api/adminApi.js` — Authenticated Axios client with JWT expiry check, session verification, filter/pagination APIs, and `fetchEvidenceImageUrl` (Blob fetch via `Authorization` header).
- `src/components/SecureEvidenceImage.jsx` — Safely renders protected images via short-lived object URLs revoked on unmount.
- `src/components/ProtectedRoute.jsx` — Fail-closed route guard calling lightweight `GET /api/admin/session`.

