import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, getUserById } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getMentorStatus } from "@/lib/mentor";

const patchSchema = z.object({
  displayName: z.string().min(2).max(60).optional(),
  bio: z.string().max(240).optional(),
  targetCompanies: z.string().max(180).optional(),
  dailyGoalHours: z.number().min(0.5).max(16).optional(),
  editorFontSize: z.number().int().min(11).max(22).optional(),
  pyodideBaseUrl: z.string().url().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ user, mentor: getMentorStatus() });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }
  const d = parsed.data;
  const db = getDb();
  db.prepare(
    `UPDATE user_profiles SET
      display_name = COALESCE(?, display_name),
      bio = COALESCE(?, bio),
      target_companies = COALESCE(?, target_companies),
      daily_goal_hours = COALESCE(?, daily_goal_hours),
      editor_font_size = COALESCE(?, editor_font_size),
      pyodide_base_url = COALESCE(?, pyodide_base_url),
      updated_at = ?
     WHERE user_id = ?`
  ).run(
    d.displayName ?? null,
    d.bio ?? null,
    d.targetCompanies ?? null,
    d.dailyGoalHours ?? null,
    d.editorFontSize ?? null,
    d.pyodideBaseUrl ?? null,
    new Date().toISOString(),
    user.id
  );
  return NextResponse.json({ user: getUserById(user.id), mentor: getMentorStatus() });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { action } = (await req.json()) as { action?: string };
  const db = getDb();

  if (action === "export") {
    const data = {
      exportedAt: new Date().toISOString(),
      profile: user,
      lessons: db.prepare("SELECT * FROM lesson_progress WHERE user_id = ?").all(user.id),
      submissions: db.prepare("SELECT * FROM submissions WHERE user_id = ?").all(user.id),
      interviews: db.prepare("SELECT * FROM interview_attempts WHERE user_id = ?").all(user.id),
      labs: db.prepare("SELECT * FROM lab_progress WHERE user_id = ?").all(user.id),
      projects: db.prepare("SELECT * FROM project_submissions WHERE user_id = ?").all(user.id),
      xpLog: db.prepare("SELECT * FROM xp_transactions WHERE user_id = ?").all(user.id),
    };
    return NextResponse.json({ export: data });
  }

  if (action === "reset") {
    db.prepare("DELETE FROM lesson_progress WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM submissions WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM interview_attempts WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM lab_progress WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM project_submissions WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM xp_transactions WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM user_achievements WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM daily_missions WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM revision_items WHERE user_id = ?").run(user.id);
    db.prepare("DELETE FROM skill_mastery WHERE user_id = ?").run(user.id);
    db.prepare(
      "UPDATE user_profiles SET xp = 0, level = 1, skill_points = 0, current_streak = 0, longest_streak = 0, last_active_date = NULL WHERE user_id = ?"
    ).run(user.id);
    return NextResponse.json({ ok: true, user: getUserById(user.id) });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
