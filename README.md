# CampusFind — Confidential Campus Casebook

> *"Every lost item is a case. Every return is a resolution."*

CampusFind is a privacy-first campus lost-and-found reporting and case-management platform designed with a calm, editorial **Modern Detective / Casebook** interface.

- `frontend/` — React.js Public Portal (Sujith)
- `backend/` — Core Express REST APIs 
- `admin/` — Admin Dashboard & API

CampusFind is **not** a public lost-and-found bulletin board. There are:
- **No** public lost-item or found-item catalogues
- **No** public student directories or exposed contact details
- **No** public image URLs (evidence photos load exclusively behind authenticated admin requests)
- **No** automatic silent matching that releases belongings without staff verification

Once a match is manually verified and resolved, both operational records and uploaded photos are permanently deleted, retaining only a minimal anonymized `AuditLog` entry.

## Features

- **Public Portal:** Editorial Casebook homepage with clear *I Lost Something* / *I Found Something* workflows, privacy charter, post-submission timeline, and accessible FAQ.
- **Lost & Found Reporting:** GOV.UK-style error summaries with focus management, client & server validation (email, phone, category allowlist, future-date guard, image magic-byte check, 5 MB limit), upload progress bar, value preservation on failure, and instant unique reference numbers (`CF-L-*` / `CF-F-*`).
- **Confirmation Receipts:** Copyable reference number, print stylesheet, honest expectations, and same-tab refresh persistence.
- **Staff Case Management Console:**
  - Real database-backed overview metrics, category distribution bars, and anonymized audit activity
  - Filterable, sortable, paginated Lost Reports, Found Registrations, and Rejected tabs
  - Case inspection modal with **protected evidence photo viewing**, workflow status tracking (`Submitted`, `Under Review`, `Potential Match`, `Awaiting Verification`, `Ready for Handover`, `Rejected`), and confidential staff notes
  - Side-by-side manual match resolution modal requiring explicit checkbox confirmation before purge
- **Security Hardening:** Fail-closed admin login, `scrypt` hashed password support + constant-time verification, HS256 JWT enforcement, rate limiting, path-traversal protection, security headers, and fixed MongoDB Atlas transaction detection (`ReplicaSetWithPrimary`) with compensating rollback fallback for standalone MongoDB.

## Tech Stack

- **Frontend:** React 18, Vite 5, React Router 6, Axios, Lucide Icons, custom CSS design system (`Newsreader`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Backend:** Node.js, Express 4, Mongoose 8, Multer 2, JSON Web Token
- **Database:** MongoDB Atlas (production) / MongoDB local (development)
- **Deployment:** Vercel (frontend) & Render (backend)

## Repository Structure

```text
CampusFind/
├── backend/
│   ├── index.js                 # Express app, security headers, CORS, error handling
│   ├── middleware/              # JWT auth, rate limiter, hardened Multer upload
│   ├── models/                  # LostReport, FoundQuery, AuditLog schemas
│   ├── routes/                  # /api/reports/* and /api/admin/*
│   ├── scripts/hash-password.js # Generate ADMIN_PASSWORD_HASH (scrypt)
│   ├── tests/                   # Automated unit & API security tests (node:test)
│   └── utils/                   # Shared constants & security helpers
├── frontend/
│   ├── public/favicon.svg       # Bespoke CampusFind Casebook crest
│   └── src/
│       ├── api/                 # Public & authenticated API clients
│       ├── components/          # Accessible Casebook UI components
│       ├── pages/               # Landing, Lost, Found, Success, Admin Login/Dashboard
│       └── utils/               # Validation, status meta & formatting helpers
└── docs/                        # Research, Architecture, Security, Testing, Roadmap, Deployment
```

## Local Setup

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
# Generate a hashed admin password:
node scripts/hash-password.js "YourStrongLocalPassword"
# Configure MONGODB_URI, JWT_SECRET, ADMIN_USERNAME, and ADMIN_PASSWORD_HASH in .env
npm run dev
```

### 2. Frontend
```bash
cd frontend
npm install
# Create .env.local with VITE_API_URL=http://localhost:5000 (or leave empty to use Vite proxy)
npm run dev
```

## Running Tests & Production Build

```bash
# Backend unit & API security tests
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

## Documentation

- [Product Research & Design Rationale](docs/PRODUCT_RESEARCH.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security & Privacy Review](docs/SECURITY_REVIEW.md)
- [Testing Checklist & Results](docs/TESTING_CHECKLIST.md)
- [Product Roadmap](docs/PRODUCT_ROADMAP.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
