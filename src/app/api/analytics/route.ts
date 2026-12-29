import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { TOTAL_MODULES, WORLDS } from "@/data/curriculum-worlds";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();

  const lessonsCompleted = Number(
    (db.prepare("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = ? AND boss_passed = 1").get(user.id) as { c: number }).c
  );
  const avgLessonMastery = Number(
    (db.prepare("SELECT COALESCE(ROUND(AVG(mastery_score)), 0) as v FROM lesson_progress WHERE user_id = ?").get(user.id) as { v: number }).v
  );

  const subStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as passed,
              COALESCE(ROUND(AVG(execution_ms)), 0) as avg_ms
       FROM submissions WHERE user_id = ?`
    )
    .get(user.id) as { total: number; passed: number | null; avg_ms: number };

  const intStats = db
    .prepare(
      `SELECT COUNT(*) as total, COALESCE(ROUND(AVG(score)), 0) as avg_score
       FROM interview_attempts WHERE user_id = ?`
    )
    .get(user.id) as { total: number; avg_score: number };

  const labsPassed = Number(
    (db.prepare("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = ? AND passed = 1").get(user.id) as { c: number }).c
  );
  const projectsPassed = Number(
    (db.prepare("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = ? AND passed = 1").get(user.id) as { c: number }).c
  );

  const masteryRows = db
    .prepare("SELECT topic_key, world_slug, lesson_score, coding_score, interview_score, overall_mastery FROM skill_mastery WHERE user_id = ? ORDER BY overall_mastery DESC")
    .all(user.id) as { topic_key: string; world_slug: string; overall_mastery: number }[];

  // Weekly XP buckets for last 7 days
  const days: { date: string; label: string; xp: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const row = db
      .prepare("SELECT COALESCE(SUM(amount), 0) as xp FROM xp_transactions WHERE user_id = ? AND substr(created_at, 1, 10) = ?")
      .get(user.id, iso) as { xp: number };
    days.push({
      date: iso,
      label: d.toLocaleDateString("en-US", { weekday: "short" }),
      xp: Number(row.xp),
    });
  }

  // World mastery breakdown
  const worldMastery = WORLDS.map((w) => {
    const wRows = db
      .prepare("SELECT COALESCE(ROUND(AVG(mastery_score)), 0) as m, SUM(boss_passed) as done FROM lesson_progress WHERE user_id = ? AND world_slug = ?")
      .get(user.id, w.slug) as { m: number; done: number | null };
    return {
      world: w.shortTitle,
      mastery: Number(wRows.m || 0),
      completed: Number(wRows.done || 0),
      total: w.modules.length,
    };
  });

  const codingAccuracy = subStats.total ? Math.round((Number(subStats.passed || 0) / subStats.total) * 100) : 0;

  const recommendations: string[] = [];
  if (lessonsCompleted === 0) {
    recommendations.push("Start with World 1 → Introduction to Python and pass the Boss Test to unlock mastery tracking.");
  }
  if (masteryRows.length > 0 && masteryRows[masteryRows.length - 1].overall_mastery < 70) {
    const w = masteryRows[masteryRows.length - 1];
    recommendations.push(`Prioritize revising "${w.topic_key}" (${w.overall_mastery}% mastery) via the Revision Center.`);
  }
  if (intStats.total < 3) {
    recommendations.push("Complete at least 3 Interview Arena answers this week to calibrate senior-level communication.");
  }
  if (labsPassed === 0) {
    recommendations.push("Run Lab 1 (CSV Processing) in Data Engineering Labs to practice real file cleansing in Python WASM.");
  }
  if (!recommendations.length) {
    recommendations.push("Strong momentum! Push into Experienced Data Engineer interview scenarios and Advanced Projects.");
  }

  return NextResponse.json({
    user,
    kpis: {
      overallProgressPct: Math.round((lessonsCompleted / TOTAL_MODULES) * 100),
      lessonsCompleted,
      totalModules: TOTAL_MODULES,
      avgLessonMastery,
      codingAccuracy,
      totalSubmissions: subStats.total,
      avgExecutionMs: subStats.avg_ms,
      interviewAccuracy: intStats.avg_score,
      interviewAttempts: intStats.total,
      labsPassed,
      totalLabs: DATA_LABS.length,
      projectsPassed,
      totalProjects: PROJECTS.length,
    },
    weeklyXp: days,
    worldMastery,
    strongestTopics: masteryRows.slice(0, 4),
    weakestTopics: [...masteryRows].reverse().slice(0, 4),
    recommendations,
  });
}
