# CampusFind — Deployment Guide

> **Safety Gate:** Do **not** merge to `main`, change production environment variables, or deploy to Vercel/Render until all pending staging checks are approved.

## 1. Environment Variables

### Backend (Render)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `PORT` | Auto on Render | Server listening port (default `5000` locally) |
| `MONGODB_URI` | **Yes** | MongoDB Atlas connection string (replica set required for ACID transactions) |
| `JWT_SECRET` | **Yes** | Long random secret (`>= 32` characters) |
| `ADMIN_USERNAME` | **Yes** | Staff administrator username |
| `ADMIN_PASSWORD_HASH` | **Preferred** | Generated with `node backend/scripts/hash-password.js "<strong-password>"` |
| `ADMIN_PASSWORD` | Fallback only | Legacy plaintext password (remove once `ADMIN_PASSWORD_HASH` is set!) |
| `CORS_ORIGINS` | Optional | Comma-separated extra allowed frontend origins (e.g., Vercel preview URLs) |
| `UPLOAD_DIR` | Recommended | Persistent disk mount path on Render (e.g. `/var/data/uploads`) |

> **Important:** The backend now **fails closed** on `/api/admin/login` if `ADMIN_USERNAME`, `JWT_SECRET`, or a password/hash is missing. Confirm these are set on Render *before* deploying this branch!

### Frontend (Vercel)
| Variable | Required | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | **Yes** | Backend API base URL (e.g., `https://campusfind-hs26.onrender.com`) — no trailing slash |

## 2. Generating a Hashed Admin Password
Run locally (never commit the output or your password):
```bash
cd backend
node scripts/hash-password.js "YourStrongUniquePassword"
```
Copy the `scrypt:...` string into Render's `ADMIN_PASSWORD_HASH` variable and remove `ADMIN_PASSWORD` once verified.

## 3. Recommended Rollout Order
1. **Verify Render env vars** (`MONGODB_URI`, `JWT_SECRET`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD_HASH` or existing `ADMIN_PASSWORD`).
2. **Deploy Backend from feature/preview branch first** and verify `GET /api/status` returns:
   - `database: "connected"`
   - `transactions: true` (confirms Atlas `ReplicaSetWithPrimary` fix!)
3. **Run non-destructive smoke tests** on login, session verification, listing reports, and evidence image access (do NOT resolve real production records!).
4. **Deploy Frontend preview on Vercel** and verify public homepage, lost/found forms, reference numbers, mobile layout, and admin console.
5. **Merge to `main` only after approval.**

## 4. Rollback Plan
If any issue appears after deploying:
- Revert Render/Vercel to the previous production commit (`6fbf8e9`).
- Database schemas remain **100% backward compatible** with legacy records (`status: 'active'` / `'pending'`, optional `referenceNumber`, optional `internalNotes`).

## 5. Media Persistence Note
Render's free filesystem is ephemeral across restarts/deploys. Attach a persistent disk (`UPLOAD_DIR=/var/data/uploads`) or migrate media uploads to object storage (S3/R2) to retain evidence photos reliably across deployments.

