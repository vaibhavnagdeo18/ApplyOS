# ApplyOS — AI-Powered Job Application Agent

ApplyOS is a full-stack AI platform that automates job discovery and application for students and freshers. It combines a browser automation agent (TinyFish) with Google Gemini AI to search, score, and personalize job applications across multiple platforms — without manual browsing.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Frontend Pages](#frontend-pages)
- [Architecture](#architecture)
- [Data Flow](#data-flow)

---

## Features

- **AI Browser Agent** — Automated job scraping from Wellfound, LinkedIn, Y Combinator, Unstop, Internshala, and Google Jobs via TinyFish
- **Intelligent Job Scoring** — Gemini-powered fit scoring with a weighted rubric (skills, role, location, compensation, experience)
- **Resume Parsing** — Upload a PDF, DOCX, or TXT resume and auto-populate your profile using Gemini
- **AI Content Generation**:
  - Personalized cover letters
  - LinkedIn recruiter outreach messages (short + full variants)
  - Resume tailoring suggestions with gap analysis
  - Optimized search keyword extraction
- **Application History** — Persistent log of saved and applied jobs with status tracking
- **Daily Scheduled Runs** — APScheduler-based cron jobs that search and score on your behalf automatically
- **Credential Vault** — PIN-encrypted storage of platform login credentials for fully automated applications
- **Landing Page** — Marketing site with 3D animations and product demo

---

## Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18.3 | UI framework |
| TypeScript | 5.3 | Type safety |
| Vite | 5.1 | Build tool & dev server |
| TailwindCSS | 3.4 | Utility-first styling |
| React Router DOM | 7.13 | Client-side routing |
| Three.js | 0.160 | 3D WebGL animations |
| Radix UI | 1.1 | Headless UI primitives |
| Lucide React | 0.363 | Icon library |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| FastAPI | 0.109 | Async Python web framework |
| Uvicorn | 0.27 | ASGI server |
| Pydantic | 2.5 | Data validation |
| google-generativeai | 0.8.3 | Gemini 2.5 Flash integration |
| pdfplumber | 0.11 | PDF text extraction |
| python-docx | 1.1 | DOCX parsing |
| APScheduler | 3.10.4 | Scheduled/cron job execution |
| httpx | 0.26 | Async HTTP client |
| python-dotenv | 1.0 | Environment variable management |

### External Services
- **TinyFish API** — Browser automation and real-time web scraping
- **Google Gemini 2.5 Flash** — LLM for scoring, parsing, and content generation

---

## Project Structure

```
applyos_pre_submission-main/
│
├── src/                                  # React frontend
│   ├── App.tsx                           # Root component & routing
│   ├── main.tsx                          # React entry point
│   ├── lib/
│   │   └── utils.ts                      # Shared utilities (cn helper)
│   ├── utils/
│   │   ├── applicationLog.ts             # LocalStorage-based application logging
│   │   └── crypto.ts                     # PIN encryption for credential vault
│   ├── components/
│   │   ├── sections/                     # Landing page sections
│   │   │   ├── Navbar.tsx
│   │   │   ├── Hero.tsx
│   │   │   ├── Problem.tsx
│   │   │   ├── HowItWorks.tsx
│   │   │   ├── Features.tsx
│   │   │   ├── AgentStatement.tsx
│   │   │   ├── ProductMockup.tsx
│   │   │   ├── TechStack.tsx
│   │   │   ├── Comparison.tsx
│   │   │   ├── CTASection.tsx
│   │   │   └── Footer.tsx
│   │   └── ui/                           # Reusable UI components
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       ├── badge.tsx
│   │       ├── BrowserWindow.tsx
│   │       ├── WellfoundPage.tsx
│   │       ├── TechOrbit.tsx
│   │       ├── shader-animation.tsx
│   │       └── web-gl-shader.tsx
│   └── pages/
│       ├── Dashboard.tsx                 # Main job search & results
│       ├── ProfileSetup.tsx              # Multi-step profile form
│       ├── Applications.tsx              # Application history
│       └── AgentSimulation.tsx           # Visual agent demo
│
├── applyos-backend/                      # FastAPI backend
│   ├── main.py                           # App setup, CORS, session management
│   ├── models.py                         # Pydantic models
│   ├── llm.py                            # Gemini integration & AI functions
│   ├── requirements.txt
│   ├── routes/
│   │   ├── agent.py                      # Job search agent endpoints
│   │   ├── scoring.py                    # Scoring & content generation
│   │   ├── resume.py                     # Resume parsing
│   │   └── schedule.py                   # Daily scheduler endpoints
│   └── services/
│       └── gemini_scorer.py              # Job scoring business logic
│
├── index.html                            # HTML entry point
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── tsconfig.json
├── postcss.config.js
└── .env                                  # Root env (optional VITE_ vars)
```

---

## Prerequisites

- **Node.js** >= 18
- **Python** >= 3.10
- A **Google Gemini API key** (from [Google AI Studio](https://aistudio.google.com))
- A **TinyFish API key** (from [TinyFish](https://tinyfish.io)) for browser automation

---

## Environment Variables

Create a `.env` file inside the `applyos-backend/` directory:

```env
# Required — Google Gemini AI (for scoring, parsing, content generation)
GEMINI_API_KEY=your_gemini_api_key_here

# Required — TinyFish (for browser automation agent)
TINYFISH_API_KEY=your_tinyfish_api_key_here
```

> The backend accepts either `GEMINI_API_KEY` or `GOOGLE_API_KEY`. If both are set, `GEMINI_API_KEY` takes precedence.

---

## Getting Started

### 1. Install Frontend Dependencies

```bash
# From the project root
npm install
```

### 2. Install Backend Dependencies

```bash
cd applyos-backend
pip install -r requirements.txt
```

> **Note:** If you're on Python 3.13, the pinned `pydantic==2.5.0` in `requirements.txt` will fail to build. Install without strict versions instead:
> ```bash
> pip install fastapi uvicorn httpx python-dotenv pydantic google-generativeai pdfplumber python-docx python-multipart APScheduler
> ```

### 3. Configure Environment Variables

```bash
# Inside applyos-backend/
echo "GEMINI_API_KEY=your_key" > .env
echo "TINYFISH_API_KEY=your_key" >> .env
```

### 4. Start the Backend

```bash
cd applyos-backend
uvicorn main:app --reload --port 8000
```

- API running at: `http://localhost:8000`
- Interactive API docs: `http://localhost:8000/docs`

### 5. Start the Frontend

```bash
# From the project root
npm run dev
```

- App running at: `http://localhost:5173`

---

## API Reference

All endpoints are prefixed with `/api`. The backend runs on port `8000`.

### Agent

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/run-agent` | Launch a job search run (returns `runId` immediately) |
| `GET` | `/api/run-status/{run_id}` | Poll status and results for a running/completed job search |
| `GET` | `/api/health` | Health check — confirms API keys and supported platforms |

**`POST /api/run-agent` body:**
```json
{
  "platform": "internshala",
  "search_query": "frontend developer intern",
  "profile": { "...UserProfile fields..." },
  "profile_text": "plain text summary",
  "mode": "search",
  "credential": null
}
```

**`GET /api/run-status/{run_id}` response:**
```json
{
  "runId": "uuid",
  "status": "running | complete | error",
  "streamingUrl": "https://...",
  "jobs": [ { "...JobListing..." } ],
  "error": null
}
```

---

### Scoring & Content Generation

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/score-jobs` | Score a batch of jobs against a user profile |
| `POST` | `/api/generate-cover-letter` | Generate a personalized cover letter for a job |
| `POST` | `/api/recruiter-outreach` | Generate LinkedIn outreach messages (short + full) |
| `POST` | `/api/tailor-resume` | Get resume tailoring suggestions for a specific job |

**`POST /api/score-jobs` response:**
```json
{
  "scored_jobs": [ { "score": 78, "verdict": "apply", "...job fields..." } ],
  "total": 10,
  "apply_count": 4,
  "flag_count": 3,
  "skip_count": 3
}
```

---

### Resume

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/parse-resume` | Upload a PDF/DOCX/TXT resume and extract a structured profile |

**Request:** `multipart/form-data` with a `file` field.

**Response:**
```json
{
  "profile": { "...UserProfile..." },
  "chars_extracted": 3420
}
```

---

### Schedule

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/schedule` | Get current scheduled run configuration |
| `POST` | `/api/schedule` | Create or update a daily scheduled run |
| `GET` | `/api/scheduled-results` | Get job results from the last scheduled run |

**`POST /api/schedule` body:**
```json
{
  "enabled": true,
  "time": "08:00",
  "platform": "internshala",
  "query": "backend developer intern",
  "profile": { "...UserProfile..." }
}
```

---

## Frontend Pages

### `/` — Landing Page
Marketing homepage with animated sections: Hero, Problem statement, How It Works, Features, Product Mockup, Tech Stack comparison, and CTA. Includes a 3D TechOrbit animation and WebGL shader effects.

### `/profile/setup` — Profile Setup
Multi-step form (6 steps) for building your candidate profile:
1. **Personal Info** — Name, college, degree, graduation year, CGPA, city
2. **Links** — LinkedIn, GitHub, portfolio URL
3. **Skills** — Technologies, tools, certifications
4. **Experience** — Experience level, description, projects with tech stack
5. **Job Preferences** — Target roles, job types (remote/onsite/hybrid), locations, minimum stipend
6. **Advanced Settings** — Preferred platforms, fit score threshold, blacklisted companies, credential vault

Features resume upload (PDF/DOCX/TXT) with AI auto-parsing to pre-fill the form. All data is persisted to `localStorage`.

### `/dashboard` — Dashboard
The main job search interface:
- Select a platform and enter a search query
- Watch the TinyFish agent browse in real-time via live stream embed
- View AI-scored job results with verdict badges (APPLY / CONSIDER / SKIP)
- Filter results by verdict
- Expand job cards to see matched/missing skills, salary, description
- Save jobs to application history or open original URL
- Generate cover letters, recruiter messages, and resume tailoring suggestions per job

### `/applications` — Application History
Tracks all saved and applied jobs from `localStorage`. Filter by status, open job links, or clear history.

### `/agent-simulation` — Agent Demo
Visual simulation of the AI agent browsing Wellfound — used for marketing and onboarding.

---

## Architecture

### Session-Isolated Concurrency
Each job search run is assigned a unique `run_id` (UUID). State is stored in an in-memory dictionary capped at 50 sessions (oldest evicted first). This prevents concurrent users from interfering with each other's results.

### Background Task Processing
`POST /api/run-agent` returns immediately with a `runId`. The actual scraping and scoring runs asynchronously as a background task. The frontend polls `/api/run-status/{run_id}` every ~2 seconds to get live updates and the streaming video URL.

### Job Scoring Rubric (100 points)
| Component | Weight |
|---|---|
| Skills match | 40% |
| Role title alignment | 20% |
| Location preference | 15% |
| Compensation / stipend | 15% |
| Experience & education fit | 10% |

Verdict thresholds (relative to user's configured `fitThreshold`):
- `score >= fitThreshold` → **APPLY**
- `score >= fitThreshold - 20` → **CONSIDER**
- `score < fitThreshold - 20` → **SKIP**
- Company in blacklist → **auto-SKIP**

### Parallel Scoring
Jobs are scored in parallel using a `ThreadPoolExecutor` (max 5 concurrent Gemini calls) to balance throughput and API rate limits. Results are sorted by score descending before returning.

### Platform-Specific Agent Goals
Each job platform gets a custom instruction set injected into the TinyFish agent goal, handling platform-specific quirks like login walls, Cloudflare challenges (Wellfound), location filtering (India-only), and varied search UIs.

### Frontend State
- **Profile data** → `localStorage` key `applyos_profile`
- **Application history** → `localStorage` key `applyos_application_log`
- **Saved jobs** → `localStorage` key `applyos_saved_jobs`
- **Platform credentials** → `localStorage` key `applyos_credentials` (PIN-encrypted via `utils/crypto.ts`)

---

## Data Flow

```
User fills profile in ProfileSetup
        ↓
Profile saved to localStorage
        ↓
Dashboard: user selects platform + search query
        ↓
POST /api/run-agent → returns runId immediately
        ↓
Backend: Gemini optimizes search query
        ↓
Backend: TinyFish agent browses web, extracts jobs as JSON
        ↓
Backend: Jobs scored in parallel using Gemini (5 concurrent)
        ↓
Backend: Session state updated with scored jobs
        ↓
Frontend: Polling loop hits GET /api/run-status/{runId}
        ↓
Frontend: Displays scored jobs + live streaming video from TinyFish
        ↓
User: Saves/applies → logged to localStorage application history
        ↓
User: Requests cover letter / outreach / resume suggestions per job
        ↓
POST /api/generate-cover-letter, /api/recruiter-outreach, /api/tailor-resume
        ↓
AI-generated content displayed in modal/panel
```
