# SyllabFlow

**SyllabFlow** is an AI-powered academic tracker that turns your university syllabus PDFs into structured unit/topic/sub-topic trackers, personalized study roadmaps, curated learning resources, and downloadable exam-ready study notes with rendered math.

All data is stored locally in a relational SQLite database (`data/syllabflow.db`) using Node.js 22's built-in `node:sqlite` module — no external database setup required.

---

## Features

- **5-Step Onboarding Wizard** — Configures your profile, study goals, dashboard layout, theme/accent, AI provider/model, and initial subjects with zero dummy data.
- **Automatic Syllabus Import (PDF / TXT / MD / Manual)** — Upload single or multi-subject syllabus PDFs (`pdfjs-dist`), extract units, topics, and verbatim sub-topics automatically, or add/edit subjects manually.
- **Live LLM Model Discovery** — Automatically fetches available models (no hardcoded model lists) from:
  - **Google Gemini**, **OpenAI**, **Anthropic Claude**, **Groq**, **OpenRouter**, **Ollama (local)**
  - **Smart Local Analyzer** — free, offline deterministic fallback that works with zero API keys.
- **Progress & Sub-Topic Analytics** — Tracks completion in **`% completed`** across overall, subject, unit, topic, and sub-topic levels with configurable dashboard widgets, pace status, upcoming exams, and study focus timer (`+15m` / `+30m` quick logs).
- **Personalized Study Roadmap** — Generates week-by-week study plans based on available weeks and weekly study hours.
- **Dual-Tab Resource Library** — Browse **My Subjects & Syllabus** resources or **General Resources**, including curated courses, docs, YouTube videos, and playlists.
- **AI Note Maker & PDF / Markdown Export** — Generate unit-wise, selected-unit, or full-subject notes using 4 specialized prompt modes:
  - **Detailed Study Guide** (in-depth explanations, derivations, edge cases)
  - **Concise Notes** (crisp definitions, key points, worked examples)
  - **Exam Cheat Sheet** (ultra-compact last-minute recall)
  - **Exam Q&A / Viva** (1–15 mark questions, numericals, output traps & viva bank)
  - Supports optional custom addon instructions, iterative improvement feedback, saved SQLite note history, **KaTeX math rendering** in the live preview, nested lists, automatic unit-heading deduplication, prose-math cleanup, and downloadable **PDF (`jsPDF`)** / **`.md`** files.
- **Ease of Use** — History API routing (`/`, `/subjects`, `/subjects/:id`, `/analyzer`, `/notes`, `/roadmap`, `/resources`, `/settings`) that preserves the active page on reload, `Ctrl+K` / `Cmd+K` Command Palette, toast notifications, and light/dark mode with 6 accent themes.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4, Recharts, Lucide Icons |
| Math & PDF | KaTeX (`katex`), `pdfjs-dist`, `jspdf` |
| Validation | Zod |
| Backend | Express 5, TypeScript |
| Database | Node.js 22 built-in `node:sqlite` (`DatabaseSync`, WAL mode) |
| Testing | Vitest |

---

## Prerequisites

- **Node.js 22+** (required for built-in `node:sqlite`)
- **npm 10+**
- *(Optional)* An API key for Gemini, OpenAI, Anthropic, Groq, or OpenRouter — or a running local [Ollama](https://ollama.com/) instance. You can also use **Smart Local Analyzer** completely offline.

Check your versions:

```bash
node -v
npm -v
```

---

## Installation

### 1. Clone the repository & install dependencies

```bash
git clone <your-repo-url>
cd syllabflow
npm install
```

### 2. *(Optional)* Configure environment variables

Copy `.env.example` to `.env` if you want to provide server-side API keys or change the default port. You can also enter API keys directly inside the app's **Settings** page or onboarding wizard.

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Available variables in `.env.example`:

```env
GEMINI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GROQ_API_KEY=
OPENROUTER_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
PORT=4173
```

> **Note:** Never commit your `.env` file or real API keys.

---

## Running the App

### Option A: One-Click Launcher (Windows)

Double-click [`start-syllabflow.cmd`](./start-syllabflow.cmd) — it automatically:
1. Installs `node_modules` if missing
2. Builds the frontend and server if `dist/` or `dist-server/` is missing
3. Starts the SQLite server on `http://localhost:4173` (or opens the browser if already running)

To force a clean rebuild before launching:

```cmd
start-syllabflow.cmd rebuild
```

### Option B: Development Mode (with HMR)

Runs Vite and the API middleware in a single process on `http://localhost:5173`:

```bash
npm run dev
```

### Option C: Production Mode

Builds both frontend (`dist/`) and server (`dist-server/`), then runs on `http://localhost:4173`:

```bash
npm run build
npm start
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server with integrated API middleware (port `5173`) |
| `npm run build` | Build frontend (`vite build`) and compile server (`tsc -p tsconfig.server.json`) |
| `npm start` | Start production Express + SQLite server (port `4173` by default) |
| `npm run typecheck` | Run TypeScript type checks for both app and server |
| `npm test` | Run Vitest unit test suite once |
| `npm run test:watch` | Run Vitest in watch mode |

---

## Project Structure

```text
syllabflow/
├── server/
│   ├── index.ts            # Production Express server & static SPA hosting
│   ├── api-handler.ts      # REST endpoints (/api/health, /api/state, /api/models, /api/analyze, /api/notes, /api/resources)
│   ├── db.ts               # Relational SQLite database manager (data/syllabflow.db)
│   ├── llm-providers.ts    # Live model fetching & LLM completion adapters
│   └── note-prompts.ts     # 4 specialized AI note generation prompts
├── src/
│   ├── components/         # Dashboard, Subject, Onboarding, Analyzer, Notes, Roadmap, Resources, Settings, Layout, UI
│   ├── hooks/              # Global academic state store synced with SQLite
│   ├── lib/                # Local syllabus parser, roadmap, progress, resources, routing, notes/math/PDF helpers
│   ├── types/              # Shared TypeScript interfaces
│   └── __tests__/          # Vitest test suites
├── data/                   # Local SQLite database (syllabflow.db, created automatically)
├── start-syllabflow.cmd    # One-click Windows launcher
├── .env.example            # Optional environment variables template
└── package.json
```

---

## Troubleshooting

- **`node:sqlite` not found**: Upgrade to **Node.js 22+**.
- **UI looks outdated after a rebuild**: Press **`Ctrl+Shift+R`** to hard-refresh the tab. The server sends `Cache-Control: no-store` for `index.html` so normal reloads also pick up the latest bundle.
- **No LLM API key yet**: Select **Smart Local Analyzer** during onboarding or in Settings to parse syllabi and generate structured notes offline.
- **Using Ollama locally**: Ensure Ollama is running (`http://localhost:11434` by default) and pull at least one model so SyllabFlow can auto-discover it.
- **Resetting local data**: Use the reset option in **Settings**, or stop the server and remove `data/syllabflow.db`.
