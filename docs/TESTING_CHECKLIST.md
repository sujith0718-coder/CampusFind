# CampusFind — Testing Checklist & Actual Execution Results

> **Strict Honesty Policy:** Only checks actually executed in this environment are marked **PASS**. Items requiring a live staging MongoDB instance, Render/Vercel preview deploy, or real browser interaction are marked **PENDING**.

## 1. Automated Checks Executed

| Check | Command | Result |
| :--- | :--- | :--- |
| Backend syntax check (all 12 JS files) | `node --check <file>` | **PASS** |
| Frontend production build | `npm --prefix CampusFind/frontend run build` | **PASS** (`3.71s`, 0 errors) |
| Backend unit & security API suite | `npm --prefix CampusFind/backend test` | **PASS** (19/19 passed, 0 failed, 2.12s) |

## 2. Public User Flow Checklist
- [ ] Homepage renders cleanly with both **I Lost Something** and **I Found Something** actions *(PENDING live browser verification)*
- [ ] Submit valid synthetic lost report & verify MongoDB persistence *(PENDING isolated test MongoDB)*
- [ ] Returned reference number (`CF-L-XXXXXX`) displayed & copied on `/success` *(PENDING live browser verification)*
- [ ] Refresh `/success` preserves reference number via `sessionStorage` *(PENDING live browser verification)*
- [ ] Submit invalid data / missing required fields → GOV.UK Error Summary receives focus + inline field errors + `Error:` title prefix *(PENDING live browser verification)*
- [x] Backend rejects invalid email, invalid phone, unknown category, future lost date *(Covered in `tests/api.test.js`)*
- [x] Backend rejects non-image MIME types & spoofed magic bytes *(Covered in `tests/api.test.js` & `tests/security.test.js`)*
- [ ] Frontend rejects oversized (>5 MB) and invalid images before upload *(PENDING live browser verification)*
- [ ] Network failure preserves entered form values & shows recoverable error banner *(PENDING live browser verification)*

## 3. Found-Item Flow Checklist
- [x] Backend requires `itemImage` on found registration *(Covered in `tests/api.test.js`)*
- [x] Backend accepts valid PNG signature past upload filter *(Covered in `tests/api.test.js`)*
- [ ] End-to-end found registration with item + location photo & physical handover notice *(PENDING isolated test MongoDB + browser)*

## 4. Admin & Auth Flow Checklist
- [x] Valid scrypt-hashed admin login returns HS256 JWT *(Covered in `tests/api.test.js`)*
- [x] Invalid credentials return HTTP 401 *(Covered in `tests/api.test.js`)*
- [x] Missing admin auth env vars fail closed with HTTP 500 *(Covered in `tests/api.test.js`)*
- [x] Missing, expired, and non-admin role tokens rejected with HTTP 401 across all protected routes *(Covered in `tests/api.test.js`)*
- [x] Path traversal on `/api/admin/media/:filename` rejected with HTTP 400 *(Covered in `tests/api.test.js`)*
- [x] Security headers verified (`nosniff`, `DENY`, `no-referrer`, no `x-powered-by`) *(Covered in `tests/api.test.js`)*
- [ ] Interactive dashboard tabs, filters, sorting, pagination, status updates, and staff notes *(PENDING isolated test MongoDB + browser)*
- [ ] Protected evidence image loads via Bearer header and displays cleanly *(PENDING isolated test MongoDB + browser)*

## 5. Resolution & Purge Checklist (Synthetic Records Only — NEVER Run on Production!)
- [x] Missing `lostReportId` / `foundQueryId` / `resolvedCategory` returns HTTP 400 *(Covered in `tests/api.test.js`)*
- [x] Invalid ObjectId (flat & nested payload) returns HTTP 400 *(Covered in `tests/api.test.js`)*
- [x] `ReplicaSetWithPrimary` topology recognized for transactions *(Covered in `tests/security.test.js`)*
- [x] Safe media unlink handles existing, missing, and traversal paths *(Covered in `tests/security.test.js`)*
- [ ] Full DB round-trip: resolve synthetic pair → verify both deleted, media unlinked, anonymized `AuditLog` created *(PENDING isolated test MongoDB)*
- [ ] Repeat resolution returns HTTP 404 / 409 without duplicate audit log *(PENDING isolated test MongoDB)*
- [ ] Compensating rollback verified against simulated failure on standalone MongoDB *(PENDING isolated test MongoDB)*

## 6. Responsive, Console & Accessibility Checklist
- [ ] Desktop (1440px), Laptop (1280px), Tablet (768px), Mobile (390px) visual & overflow check *(PENDING live browser verification)*
- [ ] Zero console errors / failed network requests *(PENDING live browser verification)*
- [ ] Full keyboard navigation (Tab, Enter, Space, Escape on modals) *(PENDING live browser verification)*
