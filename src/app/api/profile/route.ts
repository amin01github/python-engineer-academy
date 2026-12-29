import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, getUserById } from "@/lib/auth";
import { exec, query } from "@/lib/db";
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
  await exec(
    `UPDATE user_profiles SET
      display_name = COALESCE($1, display_name),
      bio = COALESCE($2, bio),
      target_companies = COALESCE($3, target_companies),
      daily_goal_hours = COALESCE($4, daily_goal_hours),
      editor_font_size = COALESCE($5, editor_font_size),
      pyodide_base_url = COALESCE($6, pyodide_base_url),
      updated_at = $7
     WHERE user_id = $8`,
    [
      d.displayName ?? null,
      d.bio ?? null,
      d.targetCompanies ?? null,
      d.dailyGoalHours ?? null,
      d.editorFontSize ?? null,
      d.pyodideBaseUrl ?? null,
      new Date().toISOString(),
      user.id,
    ]
  );
  return NextResponse.json({ user: await getUserById(user.id), mentor: getMentorStatus() });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { action } = (await req.json()) as { action?: string };

  if (action === "export") {
    const [lessons, submissions, interviews, labs, projects, xpLog] = await Promise.all([
      query("SELECT * FROM lesson_progress WHERE user_id = $1", [user.id]),
      query("SELECT * FROM submissions WHERE user_id = $1", [user.id]),
      query("SELECT * FROM interview_attempts WHERE user_id = $1", [user.id]),
      query("SELECT * FROM lab_progress WHERE user_id = $1", [user.id]),
      query("SELECT * FROM project_submissions WHERE user_id = $1", [user.id]),
      query("SELECT * FROM xp_transactions WHERE user_id = $1", [user.id]),
    ]);
    return NextResponse.json({
      export: {
        exportedAt: new Date().toISOString(),
        profile: user,
        lessons,
        submissions,
        interviews,
        labs,
        projects,
        xpLog,
      },
    });
  }

  if (action === "reset") {
    for (const tbl of [
      "lesson_progress",
      "submissions",
      "interview_attempts",
      "lab_progress",
      "project_submissions",
      "xp_transactions",
      "user_achievements",
      "daily_missions",
      "revision_items",
      "skill_mastery",
    ]) {
      await exec(`DELETE FROM ${tbl} WHERE user_id = $1`, [user.id]);
    }
    await exec(
      "UPDATE user_profiles SET xp = 0, level = 1, skill_points = 0, current_streak = 0, longest_streak = 0, last_active_date = NULL WHERE user_id = $1",
      [user.id]
    );
    return NextResponse.json({ ok: true, user: await getUserById(user.id) });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
