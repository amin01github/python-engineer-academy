import crypto from "node:crypto";
import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as {
  __peaPool?: Pool;
  __peaSchemaPromise?: Promise<void>;
};

function getConnectionString(): string {
  const url =
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.SUPABASE_DB_URL;
  if (!url) {
    throw new Error(
      "Missing PostgreSQL connection string. Set POSTGRES_URL or DATABASE_URL in environment variables."
    );
  }
  return url;
}

function shouldUseSsl(connectionString: string): boolean {
  if (process.env.PGSSLMODE === "disable") return false;
  if (connectionString.includes("localhost") || connectionString.includes("127.0.0.1")) {
    return false;
  }
  return true;
}

function buildPoolConfig(): { connectionString: string; ssl?: { rejectUnauthorized: false } } {
  const raw = getConnectionString();
  const useSsl = shouldUseSsl(raw);
  try {
    const parsed = new URL(raw);
    if (useSsl) {
      // Remove sslmode query param so pg honors explicit ssl: { rejectUnauthorized: false }
      // (Supabase pooler cert chains trigger self-signed errors with pg's strict sslmode=require).
      parsed.searchParams.delete("sslmode");
      parsed.searchParams.delete("uselibpqcompat");
      return { connectionString: parsed.toString(), ssl: { rejectUnauthorized: false } };
    }
    return { connectionString: parsed.toString() };
  } catch {
    return {
      connectionString: raw,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    };
  }
}

export function getPool(): Pool {
  if (globalForDb.__peaPool) return globalForDb.__peaPool;
  const cfg = buildPoolConfig();
  const pool = new Pool({
    connectionString: cfg.connectionString,
    ssl: cfg.ssl,
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 10000,
  });
  globalForDb.__peaPool = pool;
  return pool;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'learner',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT 'Zero to Production-Ready Data Engineer',
    target_companies TEXT NOT NULL DEFAULT 'Amazon, Google, Microsoft',
    daily_goal_hours DOUBLE PRECISION NOT NULL DEFAULT 6.0,
    xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    skill_points INTEGER NOT NULL DEFAULT 0,
    current_streak INTEGER NOT NULL DEFAULT 0,
    longest_streak INTEGER NOT NULL DEFAULT 0,
    last_active_date TEXT,
    editor_font_size INTEGER NOT NULL DEFAULT 14,
    pyodide_base_url TEXT NOT NULL DEFAULT 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lesson_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_slug TEXT NOT NULL,
    world_slug TEXT NOT NULL,
    completed_steps_json TEXT NOT NULL DEFAULT '[]',
    easy_passed INTEGER NOT NULL DEFAULT 0,
    medium_passed INTEGER NOT NULL DEFAULT 0,
    hard_passed INTEGER NOT NULL DEFAULT 0,
    debug_passed INTEGER NOT NULL DEFAULT 0,
    explain_text TEXT,
    explain_score INTEGER NOT NULL DEFAULT 0,
    boss_score INTEGER NOT NULL DEFAULT 0,
    boss_passed INTEGER NOT NULL DEFAULT 0,
    mastery_score INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, lesson_slug)
  )`,
  `CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_slug TEXT NOT NULL,
    code TEXT NOT NULL,
    passed_count INTEGER NOT NULL DEFAULT 0,
    total_count INTEGER NOT NULL DEFAULT 0,
    execution_ms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    error_text TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS interview_attempts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    question_slug TEXT NOT NULL,
    category TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    score INTEGER NOT NULL,
    breakdown_json TEXT NOT NULL,
    feedback TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS project_submissions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_slug TEXT NOT NULL,
    completed_tasks_json TEXT NOT NULL DEFAULT '[]',
    code TEXT NOT NULL DEFAULT '',
    passed INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    solution_unlocked INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, project_slug)
  )`,
  `CREATE TABLE IF NOT EXISTS lab_progress (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lab_slug TEXT NOT NULL,
    code TEXT NOT NULL DEFAULT '',
    score INTEGER NOT NULL DEFAULT 0,
    passed INTEGER NOT NULL DEFAULT 0,
    tests_json TEXT NOT NULL DEFAULT '[]',
    attempts INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, lab_slug)
  )`,
  `CREATE TABLE IF NOT EXISTS xp_transactions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL,
    source_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, source_type, source_id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_achievements (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_slug TEXT NOT NULL,
    unlocked_at TEXT NOT NULL,
    PRIMARY KEY (user_id, achievement_slug)
  )`,
  `CREATE TABLE IF NOT EXISTS daily_missions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mission_date TEXT NOT NULL,
    slot_index INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    mission_type TEXT NOT NULL,
    target_ref TEXT NOT NULL,
    xp_reward INTEGER NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    UNIQUE (user_id, mission_date, slot_index)
  )`,
  `CREATE TABLE IF NOT EXISTS revision_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL,
    item_ref TEXT NOT NULL,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    answer TEXT NOT NULL,
    world_slug TEXT NOT NULL,
    ease_factor DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 1,
    repetitions INTEGER NOT NULL DEFAULT 0,
    due_at TEXT NOT NULL,
    last_score INTEGER,
    UNIQUE (user_id, item_type, item_ref)
  )`,
  `CREATE TABLE IF NOT EXISTS skill_mastery (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_key TEXT NOT NULL,
    world_slug TEXT NOT NULL,
    lesson_score INTEGER NOT NULL DEFAULT 0,
    coding_score INTEGER NOT NULL DEFAULT 0,
    interview_score INTEGER NOT NULL DEFAULT 0,
    overall_mastery INTEGER NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, topic_key)
  )`,
  `CREATE TABLE IF NOT EXISTS saved_snippets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    code TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS daily_study_time (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    study_date TEXT NOT NULL,
    seconds_spent INTEGER NOT NULL DEFAULT 0,
    last_heartbeat_at TEXT NOT NULL,
    PRIMARY KEY (user_id, study_date)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_xp_user_date ON xp_transactions(user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_submissions_user ON submissions(user_id, target_slug, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_interviews_user ON interview_attempts(user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_revision_due ON revision_items(user_id, due_at)`,
  `CREATE INDEX IF NOT EXISTS idx_snippets_user ON saved_snippets(user_id, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_study_time_date ON daily_study_time(study_date DESC, user_id)`,
];

async function ensureSchema() {
  if (!globalForDb.__peaSchemaPromise) {
    globalForDb.__peaSchemaPromise = (async () => {
      const pool = getPool();
      for (const stmt of SCHEMA_STATEMENTS) {
        await pool.query(stmt);
      }
    })().catch((err) => {
      globalForDb.__peaSchemaPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__peaSchemaPromise;
}

export async function query<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query<T>(sql, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function exec(sql: string, params: unknown[] = []): Promise<number> {
  await ensureSchema();
  const res = await getPool().query(sql, params);
  return res.rowCount ?? 0;
}

export function newId(prefix = "id"): string {
  return `${prefix}_${crypto.randomBytes(12).toString("hex")}`;
}
