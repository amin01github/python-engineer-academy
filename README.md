# Python Engineer Academy

> **From Zero Python Knowledge to Production-Ready Data Engineer.**

An interactive, gamified, dark-mode Python & Data Engineering mastery platform combining Duolingo-style progressive skill trees, LeetCode/HackerRank coding battles, real browser-based Python 3 execution (Pyodide WebAssembly Worker), 8 virtual-file Data Engineering Labs, 13 progressive Portfolio Projects, a 3-mode Interview Arena benchmarked for 4+ year Data Engineer interviews, SM-2 spaced repetition, performance analytics, and a secure server-side AI Mentor.

## Quick Start

```bash
cd python-engineer-academy
npm install
npm run dev
```

Open http://localhost:3000.

The app uses Node's built-in `node:sqlite` (`data/academy.db`) for zero-config local persistence — no external database setup required to start. For production/PostgreSQL deployment, use `docker-compose.yml` and `db/schema.postgres.sql`.

## Key Features

- **11 Core Sections:** Dashboard, Learning Path (9 Worlds / 160+ modules), Python Playground, Daily Missions, Coding Arena, Interview Arena, Data Engineering Labs (8), Projects (13), Revision Center (SM-2), Analytics, and Profile & Settings.
- **Real Python Execution:** Isolated browser-side Pyodide WebAssembly Web Worker (`public/pyodide-worker.js`) with stdout/stderr capture, `stdin` support, virtual file mounting (`csv`, `json`, `jsonl`, `sqlite3`), expected vs actual test-case evaluation, and infinite-loop timeout termination.
- **10-Step Lesson Engine:** Story → Understand → Visualize → Code → Experiment → Challenge (Easy/Med/Hard) → Debug → Interview → Explain → Boss Test.
- **Verified Gamification:** XP is awarded idempotently on the server (`xp_transactions` unique key) only after passing real tests, debugging scripts, explanations, labs, projects, interviews, or Boss Tests. Advanced worlds enforce prerequisite Boss Test gates.
- **AI Learning Mentor:** Server-side `/api/mentor` supports OpenAI, Gemini, or Anthropic via `.env.local` (never exposed to browser) with a built-in deterministic heuristic code reviewer & coach when no API key is configured.

## Environment Variables

Copy `.env.example` to `.env.local` to customize:
- `SESSION_SECRET`: Strong random string for signing `HttpOnly` session cookies.
- `SQLITE_DB_PATH`: Path to embedded SQLite database (defaults to `./data/academy.db`).
- `AI_PROVIDER` + `OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`: Optional server-side LLM integration.
- `NEXT_PUBLIC_PYODIDE_BASE_URL`: Optional self-hosted Pyodide URL for air-gapped networks.

## Docker & PostgreSQL Deployment

```bash
docker compose up --build
```
