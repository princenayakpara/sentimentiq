# SentimentIQ — AI-Powered Customer Feedback Intelligence Platform

> **SentimentIQ** is a production-grade, full-stack customer feedback analyzer and strategic intelligence dashboard inspired by Linear and Stripe. It automatically ingests, deduplicates, and analyzes customer feedback across support desks, email, in-app surveys, and app stores using OpenAI structured outputs and MongoDB Atlas aggregation.

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=flat&logo=next.js)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.3.0-blue?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3.3-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com)
[![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas_Mongoose_9-47A248?style=flat&logo=mongodb)](https://www.mongodb.com/atlas)
[![OpenAI](https://img.shields.io/badge/OpenAI-SDK_7.59-412991?style=flat&logo=openai)](https://openai.com)

---

## 📑 Table of Contents
- [Executive Overview](#executive-overview)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Core Application Modules](#core-application-modules)
- [Design System & Aesthetics](#design-system--aesthetics)
- [AI Engine & Dual-Mode Execution](#ai-engine--dual-mode-execution)
- [Getting Started & Local Setup](#getting-started--local-setup)
- [MongoDB Atlas Configuration](#mongodb-atlas-configuration)
- [Database Models & Indexes](#database-models--indexes)
- [API Reference Documentation](#api-reference-documentation)
- [Verification & Automated Test Suite](#verification--automated-test-suite)
- [Production Deployment to Vercel](#production-deployment-to-vercel)

---

## 🎯 Executive Overview

Modern product, engineering, and customer success teams receive thousands of unstructured feedback items across disparate channels (support tickets, NPS surveys, Discord, app store reviews). Manually triaging and tagging feedback leads to delayed bug detection, overlooked customer pain points, and unquantified churn risks.

**SentimentIQ** solves this by:
1. **Unifying Feedback Channels:** Ingests customer feedback via CSV batch uploads, API endpoints, or direct manual entry.
2. **Deterministic Deduplication:** Prevents dataset distortion using SHA-256 content-channel-date fingerprinting.
3. **Structured AI Sentiment Analysis:** Leverages OpenAI with strict Zod JSON schema validation to extract sentiment classification, confidence scores, key phrases, recurring complaints, and positive customer observations.
4. **Topic Discovery & Clustering:** Groups unstructured feedback into actionable topic clusters with sentiment breakdown ratios.
5. **Evidence-Based Strategic Intelligence:** Synthesizes executive briefings, SWOT diagnostics, and prioritized product recommendations with direct citations to verified customer feedback records.
6. **Zero Metric Fabrication:** All dashboard KPIs, ratios, and trends are computed directly from stored MongoDB data.

## Screenshots

Screenshots are not available in this repository yet; none are represented as production captures.

---

## 🛠️ Architecture & Tech Stack

```
┌─────────────────────────────────────────────────────────────┐
│                    Next.js App Router (v16)                 │
│         React 19 Server & Client Components (Turbopack)     │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
        Client UI Layer                  API Handlers Layer
  ┌────────────────────────┐      ┌───────────────────────────┐
  │ • Linear/Stripe Navy   │      │ • Route Handlers (App Dir)│
  │ • Tailwind CSS 4       │      │ • Zod Payload Validation  │
  │ • shadcn/ui Base-Nova  │      │ • Sliding Window Limiter  │
  │ • Recharts + Lucide    │      │ • Error Redaction         │
  └────────────────────────┘      └─────────────┬─────────────┘
                                                │
                 ┌──────────────────────────────┴──────────────┐
                 ▼                                             ▼
  ┌─────────────────────────────┐               ┌─────────────────────────────┐
  │      MongoDB Atlas (v9)     │               │        OpenAI Engine        │
  │ • Mongoose Cached Pool      │               │ • Structured JSON Schemas   │
  │ • Serverless-safe singletons│               │ • PII Redaction Layer       │
  │ • Unique partial indexes    │               │ • Deterministic Demo Mode   │
  │ • Aggregation pipelines     │               │   (Zero-hallucination)      │
  └─────────────────────────────┘               └─────────────────────────────┘
```

- **Framework:** Next.js 16.4.6 with App Router, Turbopack, and Partial Prerendering.
- **Frontend:** React 19.3.0, TypeScript 5, Tailwind CSS 4.3.3.
- **Component Primitives:** `@base-ui/react` with the official shadcn `base-nova` preset and Lucide icons.
- **Data Visualizations:** Recharts 3.11.0.
- **Database:** MongoDB Atlas with Mongoose 9.12.2 (serverless cached connection pooling with credential sanitization).
- **AI Integration:** Official `openai` SDK 7.59.0 using `zodResponseFormat` with deterministic fallback.
- **Parser & Validation:** PapaParse 5.7.1 and Zod 4.6.7.

---

## 📦 Core Application Modules

### 1. Executive Dashboard (`/dashboard`)
- **Metric Cards:** Total feedback volume, analysis coverage %, positive/negative/neutral sentiment counts, average customer satisfaction score, and period-over-period delta indicators.
- **Visual Analytics:** Interactive Recharts Donut sentiment distribution, time-series sentiment trend chart (positive vs. neutral vs. negative stacked timeline), and top topics frequency bar chart.
- **Recent Feedback Stream:** Real-time stream of latest customer submissions with channel badges, rating stars, and sentiment pills.
- **Quick Strategic Insights:** Executive bullets summarizing key strengths and urgent friction points.

### 2. Feedback Management (`/feedback`)
- **Full CRUD:** Create, read, edit, and delete customer feedback records with instant MongoDB persistence.
- **Multi-Factor Filters:** Filter by sentiment (Positive, Negative, Neutral), channel (Support, Email, Survey, App Store, Social, Chat), rating (1–5 stars), analysis status, or date range.
- **Full-Text Search:** Server-side regex search across feedback commentary and extracted topic tags.
- **Slide-Over Detail Sheet:** Inspect full original text, extracted topics, key phrases, positive observations, complaints, confidence rating, and analysis mode.
- **Bulk Operations:** Select multiple records to trigger batch AI analysis, reset status, or execute bulk deletions with safety confirmation.
- **Direct CSV Export:** Download filtered or all customer records with a single click.

### 3. AI Sentiment & Entity Analysis (`/api/analyze`)
- Extracts structured customer intelligence:
  - Classification: `positive`, `negative`, `neutral`.
  - Confidence Score: `0.00` to `1.00`.
  - Topics: Array of concise noun phrases.
  - Key Phrases: Extracted meaningful phrases.
  - Complaints & Positive Observations: Direct quotes from the customer.
- PII Redaction: Automatically strips customer emails, phone numbers, and bearer credentials prior to AI inference.

### 4. Topic Discovery & Aggregation (`/topics`)
- Clusters customer feedback into recurring themes.
- Shows total occurrences, positive vs. negative volume, and average confidence.
- Recurring Complaints Drawer: Groups top reported pain points and shows all cited supporting feedback records.

### 5. Executive Summaries (`/summary`)
- Generates 2–4 sentence high-level executive summaries over any selected date range or custom feedback batch.
- Highlights top positive experiences, complaints, and immediate product actions.
- Automatically links every summary bullet to supporting customer feedback IDs.

### 6. Strategic Business Insights (`/insights`)
- Generates deep strategic business intelligence briefings with optional custom focus inquiries (e.g. *"Enterprise onboarding drop-off"* or *"Billing disputes"*).
- Executive Overview, Sentiment Breakdown, Key Diagnostic Findings, Recurring Churn Risks with impact quantification, and Prioritized Recommendations (High, Medium, Low).
- Includes one-click CSV export and printable boardroom PDF formatting (`@media print`).

### 7. CSV Batch Ingestion (`/import`)
- Drag-and-drop or paste CSV files up to 5MB.
- Flexible header detection: auto-maps `text`, `source`, `rating`, and `date`.
- Row-Level Validation: Identifies empty text, invalid ratings (>5), and intra-file duplicates.
- Database Deduplication: Compares SHA-256 dedupe keys against MongoDB Atlas to prevent duplicate ingestion.
- Preview & Batch Ingestion: Displays validation summary table prior to committing records.
- Downloadable Sample CSV template provided in-app.

### 8. Saved Reports Archive (`/reports`)
- Central repository of all generated Executive Summaries and Strategic Business Insight briefings.
- Search by title or summary keywords; filter by report type.
- Interactive Detail Modal with full citation explorer.
- One-click CSV and printable PDF export.

### 9. Workspace Settings & Diagnostics (`/settings`)
- Configurable workspace name, default channel, default time horizon, and batch size.
- Configurable AI confidence threshold slider (10% to 95%).
- Live MongoDB Atlas connection diagnostics and engine status indicator.
- Idempotent Seed Demo Data action button.

---

## 🎨 Design System & Aesthetics

SentimentIQ employs a dark navy SaaS visual identity inspired by **Linear**, **Stripe**, and modern developer tools:
- **Base Canvas:** Deep navy `#0B1020` with subtle border contrast (`border-slate-800`).
- **Elevated Surfaces:** `#0E152E` cards with glassmorphism backdrop blurs.
- **Color Accents:** Electric indigo `#6366f1` and violet `#8b5cf6` glow accents.
- **Semantic Palettes:**
  - Positive: Emerald `#10b981` / `#34d399`
  - Negative: Rose `#f43f5e` / `#fb7185`
  - Neutral: Slate `#94a3b8` / Sky `#38bdf8`
  - Demo/Seed: Amber `#f59e0b`
- **Responsive Shell:** Collapsible desktop sidebar, sticky topbar with breadcrumbs, quick search modal (`Cmd+K`), notifications popover, and responsive mobile sheet drawer.

---

## 🤖 AI Engine & Dual-Mode Execution

SentimentIQ features a transparent **Dual-Engine Architecture**:

1. **AI Mode (OpenAI Active):**
   - Active when `OPENAI_API_KEY` is present.
   - Uses OpenAI structured outputs (`response_format: zodResponseFormat(...)`) with strict JSON schema compliance.
   - Strips sensitive PII (emails, phone numbers, tokens) using server-side regex sanitization.

2. **Deterministic Demo Mode (Zero Key Required):**
   - Active when no `OPENAI_API_KEY` is configured.
   - Generates realistic, reproducible sentiment classifications and topic clusters using verified rule-based sentiment lexicon heuristics.
   - **Zero Fabrication:** Clearly labeled as `Demo Mode` across the entire application with explanatory tooltips. Never fabricates AI metrics or pretends demo heuristics are real model outputs.

---

## 🚀 Getting Started & Local Setup

### 1. Prerequisites
- **Node.js:** v20.9.0 or higher (required by the installed Next.js release).
- **Package Manager:** `npm` (included with Node).
- **Database:** Free MongoDB Atlas cluster (M0 or higher).

### 2. Clone and Install Dependencies
```bash
git clone <repository-url>
cd sentimentiq
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your configuration:
```env
# MongoDB Atlas Connection URI (Required)
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/sentimentiq?retryWrites=true&w=majority

# OpenAI API (Optional - runs in Demo Mode if left blank)
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini

# Application Host URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Administrator login (no public registration)
AUTH_SECRET=<at-least-32-random-bytes>
ADMIN_EMAIL=<administrator-email>
ADMIN_PASSWORD_HASH=<generated-scrypt-hash>
```

Generate an Auth.js secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. Create the password hash with `npm run auth:hash-password` in an interactive terminal and enter a password of at least 12 characters. The hash utility does not echo the password. Keep these values in `.env.local` locally and use the deployment platform's encrypted environment settings in production. Never commit them.

### 4. Seed Benchmark Demo Records
Populate MongoDB Atlas with 15 realistic multi-channel customer records and an initial strategic report:
```bash
npm run seed
```

### 5. Launch the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🍃 MongoDB Atlas Configuration

1. Create a free M0 cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a database user under **Security > Database Access** with read and write privileges limited to the SentimentIQ database.
3. Configure Network Access under **Security > Network Access**:
   - For local development: Add your current IP address.
   - For production, allow only trusted static outbound IP addresses. If the deployment platform does not provide static egress, configure a supported static-egress solution or a private network path before connecting Atlas. Do not allow all IP addresses.
4. Copy your connection string under **Database > Connect > Drivers > Node.js** and set it as `MONGODB_URI` in `.env.local` or the deployment platform's encrypted environment settings.

---

## 🗄️ Database Models & Indexes

### Feedback Collection (`FeedbackModel`)
| Field | Type | Description |
|---|---|---|
| `text` | String | Raw feedback commentary (max 5,000 chars) |
| `source` | Enum | `support`, `email`, `survey`, `app_store`, `social`, `chat`, `other` |
| `rating` | Number (1–5) | Optional customer rating score |
| `submittedAt` | Date | Timestamp feedback was submitted |
| `sentiment` | Enum | `positive`, `negative`, `neutral` (null when pending) |
| `confidence` | Number (0–1) | AI or heuristic confidence score |
| `topics` | String[] | Extracted noun topic tags |
| `keyPhrases` | String[] | Meaningful key phrases |
| `complaints` | String[] | Specific cited complaints |
| `positiveObservations` | String[] | Specific positive customer observations |
| `analysisStatus` | Enum | `pending`, `processing`, `completed`, `failed` |
| `analysisMode` | Enum | `ai`, `demo` |
| `isSeed` | Boolean | Flags benchmark demo records |
| `dedupeKey` | String | Unique SHA-256 hash `sha256(text|source|day)` |

**Indexes:**
- `{ dedupeKey: 1 }` (Unique, partialFilterExpression for non-null strings)
- `{ submittedAt: -1 }`
- `{ source: 1, submittedAt: -1 }`
- `{ sentiment: 1, submittedAt: -1 }`
- `{ analysisStatus: 1, submittedAt: -1 }`
- `{ text: "text", topics: "text" }` (Full-text search index)

### Report Collection (`ReportModel`)
Stores Executive Summaries and Strategic Business Intelligence briefings.

**Indexes:**
- `{ createdAt: -1 }`
- `{ type: 1, createdAt: -1 }`
- `{ supportingFeedbackIds: 1 }`

---

## 🔌 API Reference Documentation

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | System diagnostics: MongoDB Atlas status and AI mode |
| `GET` | `/api/analytics` | Dashboard KPIs, sentiment distribution, and trends |
| `GET` | `/api/feedback` | Paginated, filtered, and searchable feedback records |
| `POST` | `/api/feedback` | Create a new customer feedback record |
| `GET` | `/api/feedback/[id]` | Retrieve a single feedback record |
| `PATCH` | `/api/feedback/[id]` | Update rating, channel, or text of a record |
| `DELETE` | `/api/feedback/[id]` | Delete a feedback record |
| `POST` | `/api/feedback/bulk` | Bulk delete or reset analysis status for selected IDs |
| `GET` | `/api/feedback/export` | Download filtered feedback records as CSV |
| `POST` | `/api/analyze` | Trigger single or batch AI sentiment analysis |
| `GET` | `/api/topics` | Aggregated topic frequencies and recurring complaints |
| `POST` | `/api/summary` | Generate an Executive Feedback Summary |
| `POST` | `/api/insights` | Generate Strategic Business Intelligence Briefing |
| `GET` | `/api/reports` | List saved summary and insight reports |
| `GET` | `/api/reports/[id]` | Retrieve report details with supporting customer quotes |
| `DELETE` | `/api/reports/[id]` | Delete a saved report |
| `GET` | `/api/reports/[id]?export=csv` | Download saved report as formatted CSV |
| `POST` | `/api/import/validate` | Validate CSV file structure, headers, and detect duplicates |
| `POST` | `/api/import/commit` | Commit validated CSV rows in batches |
| `GET` | `/api/settings` | Retrieve workspace preferences |
| `PUT` | `/api/settings` | Update workspace preferences and thresholds |
| `POST` | `/api/settings/seed` | Trigger database seed from within the UI |

---

## 🧪 Verification & Automated Test Suite

SentimentIQ comes with automated verification scripts testing every module against MongoDB:

```bash
# Test 1: Verify MongoDB connection, models, CRUD, and deduplication
npm run test:db

# Test 2: Verify live analytics calculations and aggregation pipelines
npm run test:analytics

# Test 3: Test Feedback CRUD, pagination, and filtering API handlers
npm run test:feedback

# Test 4: Test AI Sentiment classification, topics, and executive summary
npm run test:phase6

# Test 5: Test Business Insights generation and report persistence
npm run test:phase7

# Test 6: Test CSV parser, schema validation, and duplicate rejection
npm run test:phase8

# Test 7: Full End-to-End Regression Test covering all workflows
npm run test:e2e

# Authentication/access-control checks (database independent)
npm run test:phase8-auth

# Production safeguards (database independent)
npm run test:phase7-production

# Lint
npm run lint
```

### TypeScript and Production Build Verification
```bash
# Type check without emitting files
npx tsc --noEmit

# Production build test
npm run build
```

---

## ☁️ Production Deployment to Vercel

SentimentIQ can be deployed to **Vercel** after configuring server-side credentials and a secure MongoDB Atlas network path:

### Option 1: Deploy with Vercel CLI
```bash
npm install -g vercel
vercel
```

### Option 2: Deploy via Vercel Web Console
1. Push your repository to GitHub.
2. In Vercel, click **Add New > Project** and import your repository.
3. In **Environment Variables**, add:
   - `MONGODB_URI`: Your MongoDB Atlas connection URI.
   - `OPENAI_API_KEY`: *(Optional)* Your OpenAI API key.
   - `OPENAI_MODEL`: `gpt-4o-mini` (or your preferred model).
   - `NEXT_PUBLIC_APP_URL`: Your Vercel production URL (e.g. `https://sentimentiq.vercel.app`).
4. Configure authentication variables before deploying: `AUTH_SECRET` (at least 32 random bytes), `ADMIN_EMAIL`, and `ADMIN_PASSWORD_HASH`. Generate the hash locally with `npm run auth:hash-password`; the utility reads the password without echoing it. Never store the plaintext password in the repository or client configuration.
5. For self-hosted deployments behind a reverse proxy, set `AUTH_TRUST_HOST=true` only when the proxy sanitizes `Host` and `X-Forwarded-Host`. Vercel sets its trusted-host signal automatically.
6. Click **Deploy**.
7. Once deployed, sign in with the configured administrator credentials, then navigate to **Settings** and click **Seed Demo Feedback Data** to populate your initial benchmark dataset.

### Administrator Authentication

The application uses Auth.js Credentials authentication with one server-provisioned administrator and encrypted, seven-day JWT sessions in HttpOnly, SameSite=Strict cookies. There is no public registration. API mutations also validate the request origin. Login and API rate limiting currently use an in-process limiter; multi-instance production deployments need a shared edge or gateway rate limit.

### Security limitations and status

- SentimentIQ is a single-admin shared workspace. It does not provide tenant isolation or public registration.
- Rate limits are process-local and do not coordinate across serverless instances.
- Production access to MongoDB Atlas requires a deployment network path with trusted static egress or private connectivity; use a narrowly scoped IP allowlist and database user.
- Auth.js credentials, MongoDB URI, and optional OpenAI key must be configured as server-side environment variables. Demo Mode works when `OPENAI_API_KEY` is absent.
- Do not use unrestricted Atlas network access as a production workaround.
- Current verification: the production build and TypeScript check pass. Lint and deployment remain pending because the login component is write-restricted in this workspace and GitHub/Vercel access is not configured.

---

## 📄 License
MIT © SentimentIQ. Built with passion for customer-obsessed engineering teams.
