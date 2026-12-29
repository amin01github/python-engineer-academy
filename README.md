# Python Engineer Academy

> **From Zero Python Knowledge to Production-Ready Data Engineer.**

An interactive, gamified, dark-mode Python & Data Engineering mastery platform combining strict stage-by-stage RPG skill trees, LeetCode/HackerRank coding battles, real browser-based Python 3 execution (Pyodide WebAssembly Worker), 8 virtual-file Data Engineering Labs, 13 progressive Portfolio Projects, a 3-mode Interview Arena benchmarked for 4+ year Data Engineer interviews, SM-2 spaced repetition, performance analytics, and a secure server-side AI Mentor.

## Quick Start

```bash
git clone https://github.com/amin01github/python-engineer-academy.git
cd python-engineer-academy
npm install
cp .env.example .env.local   # set POSTGRES_URL and SESSION_SECRET
npm run dev
```

Or run locally with Docker + PostgreSQL:

```bash
docker compose up --build
```

Open http://localhost:3000.

## Key Features

- **Strict Stage-by-Stage Progression:** Next World unlocks only after completing 100% of the previous World; next module unlocks only after passing the previous Boss Test (`>= 70%`); inside each lesson all 10 steps (`Story → Understand → Visualize → Code → Experiment → Easy/Med/Hard Challenges → Debug → Interview → Explain → Boss Test`) are strictly gated server-side and client-side. Labs (`1 → 8`) and Projects (`1 → 13`) are also strictly sequential.
- **Real Python Execution:** Isolated browser-side Pyodide WebAssembly Web Worker (`public/pyodide-worker.js`) with stdout/stderr capture, `stdin` support, virtual file mounting (`csv`, `json`, `jsonl`, `sqlite3`), expected vs actual test-case diffs, and infinite-loop timeout termination.
- **PostgreSQL + Supabase Ready:** Async `pg` connection pool (`src/lib/db.ts`) supporting `POSTGRES_URL` / `DATABASE_URL` with Row-Level Security schema in `db/schema.postgres.sql` and automatic SSL for Supabase/Neon.
- **AI Learning Mentor:** Server-side `/api/mentor` supports OpenAI, Gemini, or Anthropic via env vars (never exposed to browser) with a built-in deterministic heuristic code reviewer when no API key is set.
