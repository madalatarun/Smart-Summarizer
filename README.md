# SmartSummarizer – AI Content Simplifier

SmartSummarizer is a production-ready AI summarization platform that transforms **YouTube videos**, **public web articles**, **PDF documents**, and **plain text** into accurate, well-structured summaries powered by the **Google Gemini API**.

---

## Features

- **YouTube Video Summarizer** – Extracts real video transcripts with `youtube-transcript-api`, fetches titles via oEmbed, generates structured summaries with clickable topic timestamps, and handles missing captions gracefully.
- **Website URL Summarizer** – Validates public URLs with SSRF protection, removes ads/navigation/boilerplate with BeautifulSoup, and produces clean, structured summaries.
- **Text Summarizer** – Accepts lengthy paragraphs, essays, and raw notes; strips filler and repetition; highlights keywords; and supports **Short**, **Medium**, and **Detailed** summaries.
- **PDF Summarizer** – Parses PDFs with PyMuPDF (`fitz`), detects TOC/headings, generates **chapter-wise / section-wise summaries** plus **key concepts & definitions**, and handles scanned/encrypted PDFs gracefully.
- **Summary Results Dashboard** – Displays AI summary, important points, key takeaways, keywords, reading time & % saved, timestamps, sections, definitions, and length switcher.
- **Exports & Actions** – Copy to clipboard, **Download as TXT**, **Download as PDF** (ReportLab), **Generate Again**, and **Clear**.
- **History & Authentication** – Persistent SQLite storage via SQLAlchemy (PostgreSQL-ready via `DATABASE_URL`), bcrypt + JWT user accounts, guest session sync, and localStorage fallback.
- **Modern SaaS UI** – Crisp white & light-blue theme, dark/light mode, smooth animations, loading progress stepper, and full mobile/tablet/desktop responsiveness.

---

## Project Structure

```text
project/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, health check, error handlers
│   │   ├── config.py            # Environment settings (Pydantic Settings)
│   │   ├── database.py          # SQLAlchemy engine (SQLite default / PostgreSQL ready)
│   │   ├── models.py            # User & SummaryRecord ORM models
│   │   ├── schemas.py           # Pydantic request/response schemas
│   │   ├── auth.py              # bcrypt password hashing & JWT dependencies
│   │   ├── routers/
│   │   │   ├── auth.py          # /api/auth/register, /login, /me
│   │   │   ├── summarize.py     # /api/summarize/youtube, /url, /text, /pdf, /export/*
│   │   │   └── history.py       # /api/history CRUD
│   │   └── services/
│   │       ├── gemini_service.py   # Google Gemini API structured JSON summarization
│   │       ├── youtube_service.py  # Transcript + oEmbed extraction
│   │       ├── web_service.py      # SSRF-safe fetch + BeautifulSoup readability
│   │       ├── pdf_service.py      # PyMuPDF text, TOC & heading extraction
│   │       └── export_service.py   # TXT and ReportLab PDF generation
│   └── tests/
│       └── test_api.py          # Automated backend tests
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    └── src/
        ├── App.tsx
        ├── index.css
        ├── types/index.ts
        ├── lib/                 # Typed API client, validators, localStorage helpers
        ├── context/             # AuthContext, ThemeContext
        └── components/          # Header, Hero, SummarizerCard, SummaryDashboard,
                                 # HistoryDrawer, Features, About, AuthModal, Toast, Footer
```

---

## Prerequisites

- **Python 3.10+** (tested on Python 3.12)
- **Node.js 18+ & npm** (for running and building the React frontend)
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey)

---

## Setup & Installation

### 1. Backend Setup (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and add your secrets:

```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
JWT_SECRET_KEY=replace-with-a-long-random-secret-key
DATABASE_URL=sqlite:///./smartsummarizer.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Switching to PostgreSQL:** Replace `DATABASE_URL` with `postgresql+psycopg2://user:password@localhost:5432/smartsummarizer` and install `psycopg2-binary`. No code changes are required.

Start the backend server:

```powershell
uvicorn app.main:app --reload --port 8000
```

Interactive API docs will be available at `http://127.0.0.1:8000/docs`.

---

### 2. Frontend Setup (React + TypeScript + Tailwind CSS)

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

For a production build:

```powershell
npm run build
npm run preview
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Server health, Gemini key status, model, DB dialect |
| `POST` | `/api/summarize/youtube` | Extract YouTube transcript and summarize with Gemini |
| `POST` | `/api/summarize/url` | Fetch public webpage, strip clutter, and summarize |
| `POST` | `/api/summarize/text` | Summarize raw text with keywords & length control |
| `POST` | `/api/summarize/pdf` | Upload PDF (`multipart/form-data`) for section-wise summary |
| `POST` | `/api/summarize/export/txt` | Export summary as downloadable `.txt` |
| `POST` | `/api/summarize/export/pdf` | Export summary as formatted `.pdf` |
| `GET` | `/api/history` | List saved summaries (user or guest client ID) |
| `GET` | `/api/history/{id}` | Retrieve a single summary record |
| `DELETE` | `/api/history/{id}` | Delete a single summary |
| `DELETE` | `/api/history` | Clear all history for the current user/session |
| `POST` | `/api/auth/register` | Create user account (bcrypt + JWT) |
| `POST` | `/api/auth/login` | Sign in and obtain JWT |
| `GET` | `/api/auth/me` | Fetch current authenticated profile |

---

## Running Backend Tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```

---

## Security Notes

- **API keys are never exposed in frontend code.** All Gemini API calls execute exclusively inside the FastAPI backend.
- **SSRF Protection:** The website URL extractor blocks non-HTTP(S) schemes, `localhost`, private/loopback/link-local IP ranges, and validates every redirect target.
- **Authentication:** Passwords are hashed using `bcrypt` with per-user salts, and sessions use signed JWT bearer tokens.
- **No fabricated summaries:** If `GEMINI_API_KEY` is missing or invalid, the API returns a clear HTTP error rather than fake placeholder output.
