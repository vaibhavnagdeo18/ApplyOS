# ApplyOS — AI-Powered Job Application Agent

<div align="center">

**Automate your job search with AI.** Discover matching opportunities, tailor applications, and apply automatically across 6+ platforms.

[Features](#-key-features) • [Tech Stack](#-tech-stack) • [Quick Start](#-quick-start) • [API Reference](#-api-reference)

![React Badge](https://img.shields.io/badge/React-18-blue?logo=react) ![TypeScript Badge](https://img.shields.io/badge/TypeScript-5.3-blue?logo=typescript) ![Python Badge](https://img.shields.io/badge/Python-3.10+-blue?logo=python) ![FastAPI Badge](https://img.shields.io/badge/FastAPI-0.109-green?logo=fastapi) ![Firebase Badge](https://img.shields.io/badge/Firebase-Auth-orange?logo=firebase) ![License Badge](https://img.shields.io/badge/License-MIT-green)

</div>

---

## Overview

**ApplyOS** is a full-stack AI platform that automates job discovery, scoring, and application for students and early-career professionals. It combines browser automation (via TinyFish API) with Google Gemini AI to intelligently search, rank, and personalize job applications across multiple platforms — eliminating the tedium of manual browsing and repetitive applications.

### What Makes ApplyOS Different?
- **Fully automated** — Zero manual job board browsing required
- **Intelligent matching** — 4-layer hybrid AI scoring with preference learning
- **Personalized applications** — Auto-generated cover letters & tailored resumes
- **Secure auth** — Firebase Google sign-in + PIN-encrypted credential vault
- **Subscription tiers** — FREE / PRO / POWER with Razorpay billing
- **Data flywheel** — Learns from outcomes to improve match quality over time
- **Scheduled runs** — Daily automated searches that work while you sleep
- **Error tracking** — Sentry integration for production reliability

---

## Key Features

### Core Agent
| Feature | Description |
|---------|-------------|
| **AI Browser Agent** | TinyFish-powered scraping across Internshala, Wellfound, LinkedIn, Y Combinator, Unstop, Google Jobs |
| **4-Layer Hybrid Scoring** | Keyword match → Gemini semantic score → Preference learning → Recency boost |
| **Auto-Apply** | Fills forms and submits applications autonomously using stored credentials |
| **Mock Mode** | Set `AGENT_MOCK=true` to develop UI without consuming API quota |
| **Worker Queue** | Background executor with exponential-backoff retry for failed apply attempts |

### Personalization & AI
| Feature | Description |
|---------|-------------|
| **Cover Letter Generation** | Gemini-generated, role-specific cover letters for every application |
| **Cover Letter Editor** | Full-screen modal to review and edit generated cover letters before sending |
| **Recruiter Outreach** | LinkedIn DM templates (short/long) generated per job |
| **Resume Tailoring** | Gap analysis and keyword optimization suggestions per job |
| **Resume Parser** | Upload PDF/DOCX/TXT → Gemini extracts full profile automatically |
| **Preference Learning** | Layer 4c scoring — upweights roles/companies where past applications succeeded |

### Dashboard & Tracking
| Feature | Description |
|---------|-------------|
| **Live Dashboard** | Real-time job cards with scores, verdicts, skill match/gap |
| **Activity Feed** | Live log of every agent action during a run |
| **Stats Bar** | Applied today, total applied, flagged, success rate |
| **Controls Sidebar** | Per-run settings: confidence threshold, daily limit, blacklist, pause/resume |
| **Flagged Jobs** | Review jobs the agent flagged; approve or dismiss with one click |
| **Application Ledger** | Full history of saved/applied jobs with outcome tracking |
| **Social Sharing** | Export weekly report as image (html2canvas) and share via Web Share API / Twitter / WhatsApp |

### Outcome Feedback Loop (Data Flywheel)
| Feature | Description |
|---------|-------------|
| **Outcome Logging** | Mark applications as Interviewed / Rejected / Ghosted / No Response |
| **Correction Loop** | Override agent verdicts — training signal for preference model |
| **Stats API** | Per-user correction rate, outcome distribution, override trends |

### Billing & Subscriptions
| Feature | Description |
|---------|-------------|
| **Subscription Tiers** | FREE (150 apps/mo), PRO ₹199/mo (early adopter), POWER ₹499/mo (early adopter) |
| **Razorpay Checkout** | Native Razorpay modal — orders created server-side, payment handled client-side |
| **Webhook Tier Upgrade** | `payment.captured` webhook upgrades tier instantly |
| **TierBadge** | Usage progress bar in dashboard with upgrade CTA at 60% usage |
| **Upgrade Page** | `/upgrade` page with plan comparison and direct checkout |

### Auth & Security
| Feature | Description |
|---------|-------------|
| **Firebase Auth** | Google Sign-In via Firebase — all protected routes require authentication |
| **JWT Token Auth** | Backend reads `Authorization: Bearer <token>` — UID extracted from JWT payload |
| **Protected Routes** | `<ProtectedRoute>` wrapper redirects unauthenticated users to `/signin` |
| **PIN-Encrypted Vault** | AES-256-GCM credential vault for platform logins (Web Crypto API) |
| **Rate Limiting** | Per-IP rate limits on all API endpoints via slowapi |

### Admin & Operations
| Feature | Description |
|---------|-------------|
| **Admin Dashboard** | `/admin` — run stats, failure breakdown, active users, cost tracking, corrections overview |
| **Cost Tracker** | Per-user LLM + agent cost tracking with per-run breakdown |
| **Sentry Integration** | Opt-in error tracking via `SENTRY_DSN` env var (FastAPI + Starlette integrations) |
| **Daily Email Digest** | Resend-powered HTML email with applied/flagged/top-jobs summary |
| **Scheduled Runs** | APScheduler daily job at user-configured time |
| **Structured Logging** | JSON structured logs with timestamp, level, event, user_id, run_id |

### B2B / Partnerships
| Feature | Description |
|---------|-------------|
| **LOI Form** | `/b2b` — Bootcamp/institution letter-of-intent intake with validation |
| **LOI Storage** | Server-side storage of all LOI submissions, accessible by admin |

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| **React** | 18.3 | Component-based UI framework |
| **TypeScript** | 5.3 | Static type checking |
| **Vite** | 5.1 | Fast build tool & dev server |
| **TailwindCSS** | 3.4 | Utility-first CSS framework |
| **React Router** | 7.13 | Client-side routing + protected routes |
| **Firebase JS SDK** | 11.x | Google Sign-In, ID token generation |
| **html2canvas** | 1.4 | DOM → image capture for social sharing |
| **Three.js** | 0.160 | 3D WebGL landing page animations |
| **Lucide React** | 0.363 | Icon library |
| **Radix UI** | 1.1 | Accessible headless components |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| **FastAPI** | 0.109 | Async Python web framework |
| **Uvicorn** | 0.27 | ASGI web server |
| **Pydantic** | 2.5 | Data validation & serialization |
| **google-generativeai** | 0.8.3 | Gemini 2.5 Flash LLM |
| **firebase-admin** | 6.x | JWT token verification (production) |
| **razorpay** | 1.4+ | Payment order creation & webhook verification |
| **sentry-sdk[fastapi]** | 2.x | Error tracking & performance monitoring |
| **resend** | 2.x | Transactional email (daily digest) |
| **pdfplumber** | 0.11 | PDF text extraction |
| **python-docx** | 1.1 | DOCX file parsing |
| **APScheduler** | 3.10 | Job scheduling & cron execution |
| **slowapi** | 0.1.9 | Rate limiting |
| **httpx** | 0.26 | Async HTTP client |

### External Services
| Service | Purpose |
|---------|---------|
| **TinyFish API** | Browser automation — scrapes job boards in real time |
| **Google Gemini 2.5 Flash** | Scoring, resume parsing, cover letter generation |
| **Firebase** | Google Auth — sign-in, ID token issuance |
| **Razorpay** | Payment processing — checkout, subscriptions, webhooks |
| **Sentry** | Error tracking and performance monitoring |
| **Resend** | Transactional email — daily digest delivery |

---

## Project Structure

```
applyos_pre_submission-main/
├── src/                                    # React Frontend
│   ├── App.tsx                             # Router + ProtectedRoute auth guard
│   ├── utils/
│   │   ├── firebase.ts                     # Firebase init, getAuthHeaders(), signInWithGoogle()
│   │   ├── applicationLog.ts               # LocalStorage job log (500-entry cap)
│   │   └── crypto.ts                       # AES-256-GCM PIN-encrypted credential vault
│   │
│   ├── components/
│   │   ├── ActivityFeed.tsx                # Live agent action log
│   │   ├── ControlsSidebar.tsx             # Per-run agent configuration
│   │   ├── CoverLetterModal.tsx            # Full-screen cover letter editor
│   │   ├── JobCard.tsx                     # Job listing with score, skills, actions
│   │   ├── ScorePill.tsx                   # Color-coded match % badge
│   │   ├── StatsBar.tsx                    # KPI bar (applied, flagged, success rate)
│   │   └── TierBadge.tsx                   # Subscription tier + usage progress bar
│   │
│   └── pages/
│       ├── SignIn.tsx                      # Google Sign-In page (/signin)
│       ├── Dashboard.tsx                   # Main job search + agent control
│       ├── Applications.tsx                # Application history + social sharing
│       ├── FlaggedJobs.tsx                 # Flagged job review + corrections
│       ├── ProfileSetup.tsx                # 6-step profile wizard
│       ├── Onboarding.tsx                  # New-user onboarding flow
│       ├── Upgrade.tsx                     # Plan comparison + Razorpay checkout
│       ├── AdminDashboard.tsx              # Internal metrics + cost tracking
│       └── BootcampPartner.tsx             # B2B LOI intake form (/b2b)
│
├── applyos-backend/                        # Python FastAPI Backend
│   ├── main.py                             # App init, CORS, Sentry, router registration
│   ├── models.py                           # Pydantic request/response models
│   ├── llm.py                              # Gemini AI — scoring, cover letters, parsing
│   ├── requirements.txt                    # Python dependencies
│   │
│   ├── middleware/
│   │   └── auth.py                         # Firebase JWT decode → get_current_user() Depends
│   │
│   ├── routes/
│   │   ├── agent.py                        # POST /run-agent, GET /run-status, GET /stats
│   │   ├── scoring.py                      # Score jobs, generate cover letters, PATCH cover letter
│   │   ├── resume.py                       # Parse resume, upload file
│   │   ├── controls.py                     # Agent controls CRUD, digest trigger
│   │   ├── outcomes.py                     # Outcomes, corrections, admin metrics, costs
│   │   ├── billing.py                      # Razorpay order, webhook, tier endpoint
│   │   ├── b2b.py                          # LOI intake + retrieval
│   │   └── schedule.py                     # Daily schedule CRUD + APScheduler
│   │
│   ├── scoring/
│   │   └── hybrid.py                       # 4-layer hybrid scoring pipeline
│   │
│   ├── utils/
│   │   ├── tier.py                         # FREE/PRO/POWER limits + in-memory tier store
│   │   ├── cost_tracker.py                 # Per-user LLM + agent cost tracking
│   │   ├── outcomes.py                     # Outcome + correction storage
│   │   ├── idempotency.py                  # Applied-jobs dedup + daily count
│   │   └── logger.py                       # JSON structured logging
│   │
│   ├── notifications/
│   │   └── digest.py                       # Resend HTML email digest
│   │
│   ├── workers/
│   │   ├── executor.py                     # Background job executor
│   │   └── retry.py                        # Exponential-backoff retry logic
│   │
│   └── tests/
│       └── test_scoring.py                 # Unit tests for scoring logic
│
├── package.json
├── vite.config.ts
├── tailwind.config.js
└── .env                                    # Backend environment variables
```

---

## Environment Variables

Create `applyos-backend/.env`:

```env
# ── Required ──────────────────────────────────────────────────────────────────
GEMINI_API_KEY=your_gemini_api_key
TINYFISH_API_KEY=your_tinyfish_api_key

# ── Firebase Auth ─────────────────────────────────────────────────────────────
# Project ID is sufficient for local dev (JWT decoded without sig verification)
FIREBASE_PROJECT_ID=your_firebase_project_id
# For production — path to service account JSON for full signature verification
# FIREBASE_SERVICE_ACCOUNT=/path/to/serviceAccountKey.json

# ── Razorpay Billing ──────────────────────────────────────────────────────────
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=your_razorpay_secret
# Register POST /api/billing/webhook in Razorpay dashboard

# ── Email Digests ─────────────────────────────────────────────────────────────
RESEND_API_KEY=re_...
DIGEST_FROM_EMAIL=digest@yourdomain.com   # Must be a verified Resend domain

# ── Error Tracking ────────────────────────────────────────────────────────────
SENTRY_DSN=https://...@sentry.io/...

# ── Optional ──────────────────────────────────────────────────────────────────
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:4173
AGENT_MOCK=false          # Set true to skip TinyFish calls during UI dev
INTERNAL_KEY=secret       # Protects POST /api/internal/send-digests
```

---

## Quick Start

### Step 1: Clone & Install

```bash
git clone https://github.com/vaibhavnagdeo18/ApplyOS. applyos && cd applyos

# Frontend
npm install

# Backend (Python 3.10+)
cd applyos-backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### Step 2: Configure Environment

```bash
cp applyos-backend/.env.example applyos-backend/.env
# Fill in GEMINI_API_KEY and TINYFISH_API_KEY at minimum
```

### Step 3: Start Backend

```bash
cd applyos-backend
source .venv/bin/activate
python -m uvicorn main:app --reload --port 8000
```

Health check: `curl http://localhost:8000/api/health`

### Step 4: Start Frontend

```bash
# From project root
npm run dev
# Opens at http://localhost:5173
```

### Step 5: Sign In & Go

1. Open `http://localhost:5173`
2. Click **Get Started** → Sign in with Google (Firebase)
3. Complete profile setup at `/profile/setup`
4. Launch the agent from `/dashboard`

---

## API Reference

All endpoints prefixed with `/api`. Protected endpoints require `Authorization: Bearer <firebase_id_token>`.

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| — | — | — | Frontend obtains token via `firebase.auth().currentUser.getIdToken()` |

### Agent
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/run-agent` | Required | Launch a job search run (async, returns `runId`) |
| `GET` | `/run-status/{run_id}` | — | Poll status + results |
| `GET` | `/stats` | Required | Aggregate stats for current user |
| `GET` | `/health` | — | Service health + key status |

### Scoring & AI Content
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/score-jobs` | — | Batch score jobs against a profile |
| `POST` | `/generate-cover-letter` | — | Generate personalized cover letter |
| `PATCH` | `/runs/{run_id}/cover-letter` | Required | Save edited cover letter |
| `GET` | `/cover-letters` | Required | Retrieve all edited cover letters |
| `POST` | `/recruiter-outreach` | — | Generate LinkedIn outreach message |
| `POST` | `/tailor-resume` | — | Resume gap analysis per job |

### Resume
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/parse-resume` | — | Extract profile from PDF/DOCX/TXT |
| `POST` | `/upload-resume` | Required | Save resume file for agent form-fill |

### Outcomes & Corrections
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/outcomes` | Required | Log interview / rejected / ghosted |
| `GET` | `/outcomes` | Required | Get outcomes + stats |
| `POST` | `/corrections` | Required | Log agent verdict override |
| `GET` | `/corrections/stats` | Required | Override rate by week |
| `GET` | `/costs` | Required | Per-user LLM cost breakdown |
| `GET` | `/retry-queue` | Required | Failed apply attempts pending retry |

### Controls & Schedule
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/profile/controls` | Required | Get agent controls |
| `PATCH` | `/profile/controls` | Required | Update controls (threshold, limit, pause) |
| `GET` | `/schedule` | — | Get scheduled run config |
| `POST` | `/schedule` | — | Create/update daily schedule |
| `GET` | `/scheduled-results` | — | Results from last scheduled run |

### Billing
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/billing/tier` | Required | Current tier + limits |
| `POST` | `/billing/order/{tier}` | Required | Create Razorpay order (`pro` or `power`) |
| `POST` | `/billing/webhook` | — | Razorpay webhook (upgrades tier on `payment.captured`) |

### Admin & B2B
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/admin/metrics` | — | Run stats, user counts, correction rates, costs |
| `POST` | `/b2b/loi` | — | Submit bootcamp letter-of-intent |
| `GET` | `/b2b/lois` | — | List all LOI submissions |
| `POST` | `/internal/send-digests` | Internal key | Trigger daily digest emails |

---

## Subscription Tiers

| | FREE | PRO | POWER |
|--|------|-----|-------|
| **Price** | ₹0 | ~~₹999~~ ₹199/mo | ~~₹1,999~~ ₹499/mo |
| **Applications/month** | 150 | 50 | Unlimited |
| **Applications/day** | 5 | 10 | 50 |
| **Platforms** | 1 | 3 | 5 |
| **Preference learning** | — | Yes | Yes |
| **Full analytics** | — | — | Yes |

> 🔥 Early adopter pricing — will increase after launch.

Billing powered by Razorpay. Register `POST /api/billing/webhook` in your Razorpay dashboard with events `payment.captured` and `subscription.cancelled`.

---

## Architecture Notes

### Auth Flow
1. User signs in with Google via Firebase (`/signin`)
2. Firebase issues a signed JWT (ID token)
3. Frontend calls `getIdToken()` before every API request
4. Backend middleware decodes the JWT to extract the Firebase UID
5. All data is scoped to that UID

In production, set `FIREBASE_SERVICE_ACCOUNT` to enable full cryptographic signature verification.

### Scoring Pipeline (4 layers)
```
Layer 1 — Keyword match (TF-IDF, skills overlap)
Layer 2 — Gemini semantic score (role relevance, compensation, experience fit)
Layer 3 — Preference learning (upweights past-success patterns)
Layer 4 — Recency boost (newer postings ranked higher)
─────────────────────────────────────────────────
Weighted sum → score 0–100 → APPLY / FLAG / SKIP verdict
```

### Session Isolation
- Each run gets a UUID (`runId`), session state kept in-memory
- Sessions capped at 100; oldest evicted automatically
- Concurrent users never share state

### Data Flywheel
- Every outcome (hired/rejected/ghosted) feeds back into preference weights
- Every correction (user overrides agent verdict) updates the model
- Over time: apply rate improves, override rate declines

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `auth/configuration-not-found` | Enable Google sign-in in Firebase Console → Authentication → Sign-in method |
| `Invalid or expired token` | Ensure `FIREBASE_PROJECT_ID` is set in `.env` and backend is restarted |
| `Address already in use` (port 8000) | `lsof -ti:8000 \| xargs kill -9` |
| Razorpay 503 | Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env` |
| Resend email fails | Verify your sender domain at resend.com/domains; use `onboarding@resend.dev` for testing (sends only to your Resend account email) |
| `ModuleNotFoundError` | Run `pip install -r requirements.txt` inside `.venv` |
| CORS errors | Add your frontend URL to `ALLOWED_ORIGINS` in `.env` |

---

## License

MIT License — see [LICENSE.md](LICENSE.md) for details.

---

Built for students and early-career professionals who shouldn't have to spend hours on job boards.
