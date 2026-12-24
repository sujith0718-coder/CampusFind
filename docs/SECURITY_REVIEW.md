# CampusFind — Security & Privacy Review

## 1. Non-Negotiable Privacy Rules
1. Only authenticated, authorized administrators can view student PII or evidence photos.
2. Zero public student directories, lost-item catalogues, or found-item catalogues.
3. Zero hardcoded credentials or committed secrets.
4. Zero stack traces or internal database errors returned to API consumers.
5. Resolved operational records and associated photos are permanently deleted after resolution, leaving only a minimal anonymized `AuditLog`.

## 2. Vulnerabilities Identified & Fixed in This Branch

| Severity | Original Issue | Remediation Implemented |
| :--- | :--- | :--- |
| **Critical** | Hardcoded fallback admin credentials (`admin` / `password123`) in `adminRoutes.js` when env vars unset | Removed fallback completely. `/api/admin/login` **fails closed** (`500`) if `ADMIN_USERNAME`, `JWT_SECRET`, or password/hash is unset. |
| **Critical** | Plaintext password comparison (`!==`) vulnerable to timing side-channels | Added `crypto.scryptSync` password hashing (`ADMIN_PASSWORD_HASH`) + `scripts/hash-password.js` + constant-time `crypto.timingSafeEqual` comparison (`safeStringEqual`). Plain `ADMIN_PASSWORD` kept strictly as compatibility fallback with constant-time compare. |
| **Critical** | Atlas transaction bypass bug (`type === 'ReplicaSet'` never matches `'ReplicaSetWithPrimary'`) & missing rollback in standalone fallback | Fixed topology check (`supportsTransactions`), added atomic status-conditioned deletes (`findOneAndDelete`), and added compensating rollback for standalone MongoDB. |
| **High** | No rate limiting on `/api/admin/login` (brute force) or `/api/reports/*` (spam / disk exhaustion) | Added memory-bounded in-memory rate limiter (`middleware/rateLimit.js`): 10 logins / 15 min, 30 submissions / 15 min, 240 admin requests / min. |
| **High** | File uploads trusted client MIME header & extension only (spoofed HTML/SVG/EXE risk) | Added magic-byte signature validation (`detectImageTypeFromMagicBytes`) for PNG, JPEG, and WebP, unlinking rejected files immediately. |
| **High** | `safeUnlink` lacked path-traversal protection | Replaced with `isSafeFilename` + `resolveSafeUploadPath` enforcing `path.basename` and strict `uploadDir + path.sep` containment. |
| **High** | `ProtectedRoute.jsx` failed **open** (set `authenticated` on network/500 error) and dumped all lost reports to check session | Changed to fail closed with clear retry screen; uses lightweight `GET /api/admin/session`. |
| **Medium** | No secure evidence photo endpoint existed; admins could not inspect uploaded images | Added `GET /api/admin/media/:filename` requiring `Authorization: Bearer <token>`, verifying filename safety AND active DB reference, streaming with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. |
| **Medium** | Missing HTTP security headers, `X-Powered-By` exposed, unbounded JSON body size | Disabled `x-powered-by`, added `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, set `express.json({ limit: '100kb' })`, added clean global JSON 404/error handlers. |
| **Medium** | JWT verify did not pin allowed signing algorithm or check `role === 'admin'` | Pinned `{ algorithms: ['HS256'] }` and strictly required `decoded.role === 'admin'`. |
| **Medium** | No category allowlist, field length caps, or future-date guard | Added `ITEM_CATEGORIES` allowlist, `FIELD_LIMITS`, digit-count phone validation, and future-date rejection. |

## 3. Remaining Risks & Honest Limitations
1. **In-memory rate limiter:** Resets on server restart and is scoped to a single Node process (acceptable for a single Render instance; upgrade to Redis/shared store if horizontally scaling).
2. **JWT stored in `localStorage`:** Standard for split-origin Vercel + Render setups without shared parent domain cookies, but carries XSS exposure risk. Mitigated by React escaping, no `dangerouslySetInnerHTML`, strict 8h expiry, and zero inline token query params. Future upgrade: BFF proxy or same-site HttpOnly cookies under a custom domain.
3. **Ephemeral disk on Render free tier:** Without a Render Persistent Disk (`UPLOAD_DIR`), uploaded images disappear after restarts/redeploys. The UI handles missing files gracefully (404 notice) rather than crashing.
4. **Password migration:** Production Render currently uses `ADMIN_PASSWORD`. After approval, generate `ADMIN_PASSWORD_HASH` via `node backend/scripts/hash-password.js "<password>"` and switch production env vars to remove plaintext storage.
5. **No multi-admin accounts / RBAC yet:** Single configured admin account per environment. Multi-user accounts, password reset, and MFA are tracked on the roadmap.
6. **Client-side SVG/EXIF stripping:** Magic-byte validation blocks non-images, but uploaded JPEGs may still contain EXIF GPS metadata. Adding image re-encoding (e.g., `sharp`) is recommended on the roadmap.
7. **Standalone MongoDB atomicity:** Compensating rollback is best-effort only; production MUST run on MongoDB Atlas (replica set) for true ACID transactions.

