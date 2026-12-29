import crypto from "node:crypto";
import { cookies } from "next/headers";
import { exec, newId, queryOne } from "./db";
import { levelFromXp, todayIsoDate } from "./utils";

const COOKIE_NAME = "pea_session";
const SESSION_DAYS = 14;

function getSecret(): string {
  return process.env.SESSION_SECRET || "pea-local-dev-secret-change-in-production-v1";
}

function isConfiguredAdminEmail(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS || "";
  if (!raw.trim()) return false;
  const list = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(token: string): string {
  return crypto.createHmac("sha256", getSecret()).update(token).digest("hex");
}

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  displayName: string;
  bio: string;
  targetCompanies: string;
  dailyGoalHours: number;
  xp: number;
  level: number;
  levelTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  skillPoints: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  editorFontSize: number;
  pyodideBaseUrl: string;
  todayStudySeconds: number;
}

export async function createSession(
  userId: string
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await exec(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
    [newId("ses"), userId, tokenHash, expiresAt.toISOString(), new Date().toISOString()]
  );
  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const store = await cookies();
  store.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || Boolean(process.env.VERCEL),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    await exec("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  }
  store.delete(COOKIE_NAME);
}

export async function getUserById(userId: string): Promise<AuthUser | null> {
  const today = todayIsoDate();
  const [row, timeRow] = await Promise.all([
    queryOne(
      `SELECT u.id, u.email, u.role, p.display_name, p.bio, p.target_companies,
              p.daily_goal_hours, p.xp, p.skill_points, p.current_streak, p.longest_streak,
              p.last_active_date, p.editor_font_size, p.pyodide_base_url
       FROM users u
       JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    ),
    queryOne<{ seconds_spent: number }>(
      "SELECT seconds_spent FROM daily_study_time WHERE user_id = $1 AND study_date = $2",
      [userId, today]
    ),
  ]);

  if (!row) return null;
  const email = String(row.email);
  let role = String(row.role);
  if (role !== "admin" && isConfiguredAdminEmail(email)) {
    role = "admin";
    await exec("UPDATE users SET role = 'admin' WHERE id = $1", [userId]);
  }
  const xp = Number(row.xp ?? 0);
  const lvl = levelFromXp(xp);
  return {
    id: String(row.id),
    email,
    role,
    displayName: String(row.display_name),
    bio: String(row.bio ?? ""),
    targetCompanies: String(row.target_companies ?? "Amazon, Google, Microsoft"),
    dailyGoalHours: Number(row.daily_goal_hours ?? 6),
    xp,
    level: lvl.level,
    levelTitle: lvl.title,
    currentLevelXp: lvl.currentLevelXp,
    nextLevelXp: lvl.nextLevelXp,
    progressPct: lvl.progressPct,
    skillPoints: Number(row.skill_points ?? 0),
    currentStreak: Number(row.current_streak ?? 0),
    longestStreak: Number(row.longest_streak ?? 0),
    lastActiveDate: row.last_active_date ? String(row.last_active_date) : null,
    editorFontSize: Number(row.editor_font_size ?? 14),
    pyodideBaseUrl: String(
      row.pyodide_base_url ?? "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/"
    ),
    todayStudySeconds: Number(timeRow?.seconds_spent ?? 0),
  };
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const row = await queryOne<{ user_id: string; expires_at: string }>(
    "SELECT user_id, expires_at FROM sessions WHERE token_hash = $1",
    [hashToken(token)]
  );

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await exec("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
    return null;
  }
  return getUserById(row.user_id);
}

export async function createUserAccount(
  email: string,
  password: string,
  displayName: string
): Promise<AuthUser> {
  const id = newId("usr");
  const now = new Date().toISOString();
  const cleanEmail = email.trim().toLowerCase();
  const role = isConfiguredAdminEmail(cleanEmail) ? "admin" : "learner";
  await exec(
    "INSERT INTO users (id, email, password_hash, role, created_at) VALUES ($1, $2, $3, $4, $5)",
    [id, cleanEmail, hashPassword(password), role, now]
  );
  await exec(
    "INSERT INTO user_profiles (user_id, display_name, updated_at) VALUES ($1, $2, $3)",
    [id, displayName.trim(), now]
  );
  const user = await getUserById(id);
  if (!user) throw new Error("Failed to create user profile");
  return user;
}
