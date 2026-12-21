# 🎓 SyllabFlow

### Your AI-Powered Academic Companion

**Turn your university syllabus into a smarter study plan.**

SyllabFlow is an AI-powered academic tracker that transforms university syllabus PDFs into structured unit, topic, and sub-topic trackers, personalized study roadmaps, curated learning resources, and downloadable exam-ready study notes with beautifully rendered mathematics.

All your academic data is stored locally in a relational **SQLite database**, powered by Node.js 22's built-in `node:sqlite` module. No external database setup required!

---

## ✨ Features

### 🚀 Smart Onboarding
- **5-Step Onboarding Wizard** to configure your profile, study goals, dashboard layout, themes, AI provider/model, and initial subjects.
- Clean setup experience with zero dummy data.

### 📚 Intelligent Syllabus Management
- Import syllabi from **PDF, TXT, Markdown, or manual entry**.
- Automatically extract units, topics, and verbatim sub-topics from single or multi-subject PDFs using `pdfjs-dist`.
- Add, edit, and organize subjects manually.

### 🤖 AI Model Integration
- **Live LLM Model Discovery** — Automatically fetches available models without relying on hardcoded model lists.
- Supports multiple AI providers:
  - Google Gemini
  - OpenAI
  - Anthropic Claude
  - Groq
  - OpenRouter
  - Ollama (Local LLMs)
- **Smart Local Analyzer** — Free, offline, deterministic fallback that works without API keys.

### 📊 Academic Progress Tracking
- Track completion percentages across:
  - Overall academic progress
  - Individual subjects
  - Units
  - Topics
  - Sub-topics
- Customizable dashboard widgets.
- Study pace indicators and upcoming exam tracking.
- Built-in study focus timer with `+15m` and `+30m` quick logs.

### 🗓️ Personalized Study Roadmaps
- Generate week-by-week study plans.
- Customize roadmaps based on available weeks and weekly study hours.
- Organize your academic preparation more effectively.

### 🔎 Curated Learning Resources
- **My Subjects & Syllabus** — Resources tailored to your subjects.
- **General Resources** — Explore additional learning materials.
- Discover curated courses, documentation, YouTube videos, and playlists.

### 📝 AI Note Maker

Generate exam-ready notes at the unit, selected-unit, or full-subject level.

Choose from four specialized note-generation modes:

| Mode | Description |
|---|---|
| 📖 Detailed Study Guide | In-depth explanations, step-by-step derivations, and edge cases |
| ⚡ Concise Notes | Crisp definitions, key takeaways, and worked examples |
| 🎯 Exam Cheat Sheet | Ultra-compact revision points, syntax, and comparisons |
| 🎤 Exam Q&A / Viva | 1–15 mark questions, numericals, output traps, and viva questions |

**Additional capabilities:**
- Custom addon instructions.
- Iterative improvement through feedback.
- Saved note-generation history in SQLite.
- KaTeX-powered mathematical rendering.
- Nested list support.
- Automatic unit-heading deduplication.
- Prose-math cleanup.
- Downloadable PDF (`jsPDF`) and Markdown (`.md`) exports.

### 🎨 Modern User Experience
- Light and dark themes.
- 6 customizable accent themes.
- History API routing with page persistence on reload.
- `Ctrl + K` / `Cmd + K` Command Palette.
- Toast notifications.
- Clean and intuitive navigation.

---

## 🛠️ Tech Stack

SyllabFlow is built using modern web technologies.

| Layer | Technologies |
|---|---|
| 🎨 Frontend | React 19, TypeScript, Vite 6 |
| 💅 Styling | Tailwind CSS v4 |
| 📈 Charts | Recharts |
| 🎭 Icons | Lucide Icons |
| 🧮 Math Rendering | KaTeX |
| 📄 PDF Processing | pdfjs-dist, jsPDF |
| 🧩 Validation | Zod |
| ⚙️ Backend | Express 5, TypeScript |
| 🗄️ Database | Node.js 22 built-in SQLite |
| 🧪 Testing | Vitest |

---

## 📋 Prerequisites

Before installing SyllabFlow, make sure you have:

- **Node.js 22+** (required for built-in `node:sqlite`).
- **npm 10+**.
- An optional API key for Gemini, OpenAI, Anthropic, Groq, or OpenRouter, or a running Ollama instance.

> 💡 **No API key? No problem!** You can use the Smart Local Analyzer completely offline.

### Check Your Versions

```bash
node -v
npm -v
```

---

## 📥 Installation

### 1️⃣ Clone the Repository

```bash
git clone <your-repo-url>
cd syllabflow
```

### 2️⃣ Install Dependencies

```bash
npm install
```

### 3️⃣ Configure Environment Variables (Optional)

Copy `.env.example` to `.env` if you want to configure server-side API keys or change the default port.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

### Available Environment Variables

```env
GEMINI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GROQ_API_KEY=
OPENROUTER_API_KEY=
OLLAMA_BASE_URL=http://localhost:11434
PORT=4173
```

> 🔒 **Security Notice:** Never commit your `.env` file or expose your real API keys publicly.

You can also configure API keys directly through the application's Settings page or onboarding wizard.

---

## ▶️ Running the Application

SyllabFlow offers three ways to launch the application.

### 🪟 Option A: One-Click Launcher (Windows)

Simply double-click:

```cmd
start-syllabflow.cmd
```

The launcher automatically:

1. Installs `node_modules` if missing.
2. Builds the frontend and server if `dist/` or `dist-server/` is missing.
3. Starts the SQLite server at `http://localhost:4173`, or opens the browser if already running.

**Force a clean rebuild:**

```cmd
start-syllabflow.cmd rebuild
```

### ⚡ Option B: Development Mode

Run Vite and the API middleware in a single process with Hot Module Replacement (HMR).

```bash
npm run dev
```

🌐 Development URL: `http://localhost:5173`

### 🚀 Option C: Production Mode

Build both the frontend and backend:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

🌐 Production URL: `http://localhost:4173`

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server with HMR |
| `npm run build` | Build frontend and compile the server |
| `npm start` | Start the production Express + SQLite server |
| `npm run typecheck` | Run TypeScript checks for frontend and backend |
| `npm test` | Run the Vitest test suite |
| `npm run test:watch` | Run Vitest in watch mode |

---

## 📁 Project Structure

```text
syllabflow/
│
├── 📂 server/
│   ├── index.ts             # Production Express server & SPA hosting
│   ├── api-handler.ts       # REST API endpoints
│   ├── db.ts                # SQLite database manager
│   ├── llm-providers.ts     # LLM provider adapters & model discovery
│   └── note-prompts.ts      # Specialized AI note-generation prompts
│
├── 📂 src/
│   ├── components/          # Dashboard, Subjects, Notes, Roadmap, UI
│   ├── hooks/               # Global academic state management
│   ├── lib/                 # Syllabus parser, roadmap, resources, PDF helpers
│   ├── types/               # Shared TypeScript interfaces
│   └── __tests__/           # Unit tests
│
├── 📂 data/                 # Local SQLite database
│   └── syllabflow.db
│
├── 📄 start-syllabflow.cmd  # One-click Windows launcher
├── 📄 .env.example          # Environment configuration template
└── 📄 package.json          # Dependencies and scripts
```

---

## 🧰 Troubleshooting

| Issue | Solution |
|---|---|
| `node:sqlite` not found | Upgrade to Node.js 22 or later. |
| UI looks outdated after rebuilding | Press `Ctrl + Shift + R` to hard-refresh the browser. |
| No LLM API key available | Select Smart Local Analyzer during onboarding or in Settings. |
| Ollama models not appearing | Ensure Ollama is running at `http://localhost:11434` and at least one model is installed. |
| Want to reset local data? | Use the reset option in Settings, or stop the server and remove `data/syllabflow.db`. |

---

## 🔐 Privacy & Data Storage

- Academic data is stored locally in SQLite.
- No external database server is required.
- AI integrations can be configured using your preferred provider.
- The Smart Local Analyzer provides an offline fallback without API keys.

> ⚠️ When using third-party AI providers, information sent to those providers is subject to their respective privacy policies.

---

## 📄 License

This project is licensed under the **MIT License**.

See the [`LICENSE`](./LICENSE) file for details.

---

## 💡 About SyllabFlow

SyllabFlow aims to make university preparation more organized, accessible, and intelligent.

From importing your syllabus to tracking your progress and generating exam-ready notes, everything you need to manage your academic journey is brought together in one place.

**Study smarter. Stay organized. Flow through your syllabus.** 🎓

---

<p align="center">
  <strong>Made with ❤️ for students, by students.</strong>
  <br />
  <sub>© 2026 SyllabFlow</sub>
</p>