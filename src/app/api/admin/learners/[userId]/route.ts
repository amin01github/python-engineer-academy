import { NextResponse } from "next/server";
import { getSessionUser, getUserById } from "@/lib/auth";
import { query } from "@/lib/db";
import { WORLDS } from "@/data/curriculum-worlds";

export async function GET(
  _req: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const admin = await getSessionUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (admin.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const { userId } = await context.params;
  const learner = await getUserById(userId);
  if (!learner) return NextResponse.json({ error: "Learner not found" }, { status: 404 });

  const startDate = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);

  const [timeRows, lessonRows, recentSubs, recentInterviews, worldRows] = await Promise.all([
    query<{ study_date: string; seconds_spent: number }>(
      "SELECT study_date, seconds_spent FROM daily_study_time WHERE user_id = $1 AND study_date >= $2 ORDER BY study_date ASC",
      [userId, startDate]
    ),
    query(
      `SELECT lesson_slug, world_slug, easy_passed, medium_passed, hard_passed, debug_passed,
              explain_score, boss_score, boss_passed, mastery_score, updated_at
       FROM lesson_progress WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20`,
      [userId]
    ),
    query(
      `SELECT id, target_type, target_slug, passed_count, total_count, status, execution_ms, created_at
       FROM submissions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 15`,
      [userId]
    ),
    query(
      `SELECT id, mode, question_slug, category, score, feedback, created_at
       FROM interview_attempts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [userId]
    ),
    query<{ world_slug: string; done: string; avg_m: string }>(
      `SELECT world_slug,
              SUM(CASE WHEN boss_passed = 1 THEN 1 ELSE 0 END) as done,
              COALESCE(ROUND(AVG(mastery_score)), 0) as avg_m
       FROM lesson_progress WHERE user_id = $1 GROUP BY world_slug`,
      [userId]
    ),
  ]);

  const timeByDate = new Map(timeRows.map((r) => [r.study_date, Number(r.seconds_spent)]));
  const dailyTime14d: { date: string; label: string; seconds: number; minutes: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const sec = timeByDate.get(iso) ?? 0;
    dailyTime14d.push({
      date: iso,
      label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      seconds: sec,
      minutes: Math.round((sec / 60) * 10) / 10,
    });
  }

  const wMap = new Map(worldRows.map((w) => [w.world_slug, w]));
  const worldProgress = WORLDS.map((w) => ({
    world: w.shortTitle,
    completed: Number(wMap.get(w.slug)?.done ?? 0),
    total: w.modules.length,
    mastery: Number(wMap.get(w.slug)?.avg_m ?? 0),
  }));

  return NextResponse.json({
    learner,
    dailyTime14d,
    worldProgress,
    lessonRows,
    recentSubs,
    recentInterviews,
  });
}
