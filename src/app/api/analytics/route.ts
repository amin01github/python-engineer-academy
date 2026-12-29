import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { TOTAL_MODULES, WORLDS } from "@/data/curriculum-worlds";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";
import { todayIsoDate } from "@/lib/utils";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const today = todayIsoDate();

  const [
    lessonsDoneR,
    avgLessonR,
    subStats,
    intStats,
    labsPassedR,
    projectsPassedR,
    masteryRows,
    totalStudyR,
    todayStudyR,
  ] = await Promise.all([
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = $1 AND boss_passed = 1", [user.id]),
    queryOne<{ v: string }>("SELECT COALESCE(ROUND(AVG(mastery_score)), 0) as v FROM lesson_progress WHERE user_id = $1", [user.id]),
    queryOne<{ total: string; passed: string | null; avg_ms: string }>(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as passed,
              COALESCE(ROUND(AVG(execution_ms)), 0) as avg_ms
       FROM submissions WHERE user_id = $1`,
      [user.id]
    ),
    queryOne<{ total: string; avg_score: string }>(
      "SELECT COUNT(*) as total, COALESCE(ROUND(AVG(score)), 0) as avg_score FROM interview_attempts WHERE user_id = $1",
      [user.id]
    ),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = $1 AND passed = 1", [user.id]),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = $1 AND passed = 1", [user.id]),
    query<{ topic_key: string; world_slug: string; overall_mastery: number }>(
      "SELECT topic_key, world_slug, lesson_score, coding_score, interview_score, overall_mastery FROM skill_mastery WHERE user_id = $1 ORDER BY overall_mastery DESC",
      [user.id]
    ),
    queryOne<{ s: string }>(
      "SELECT COALESCE(SUM(seconds_spent), 0) as s FROM daily_study_time WHERE user_id = $1",
      [user.id]
    ),
    queryOne<{ s: string }>(
      "SELECT COALESCE(seconds_spent, 0) as s FROM daily_study_time WHERE user_id = $1 AND study_date = $2",
      [user.id, today]
    ),
  ]);

  const lessonsCompleted = Number(lessonsDoneR?.c ?? 0);
  const avgLessonMastery = Number(avgLessonR?.v ?? 0);
  const totalSubs = Number(subStats?.total ?? 0);
  const passedSubs = Number(subStats?.passed ?? 0);
  const avgExecutionMs = Number(subStats?.avg_ms ?? 0);
  const intTotal = Number(intStats?.total ?? 0);
  const intAvg = Number(intStats?.avg_score ?? 0);
  const labsPassed = Number(labsPassedR?.c ?? 0);
  const projectsPassed = Number(projectsPassedR?.c ?? 0);
  const todayStudySeconds = Number(todayStudyR?.s ?? 0);
  const totalStudySeconds = Number(totalStudyR?.s ?? 0);

  const days: { date: string; label: string; xp: number }[] = [];
  const weeklyStudyTime: { date: string; label: string; seconds: number; minutes: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short" });
    const [xpRow, timeRow] = await Promise.all([
      queryOne<{ xp: string }>(
        "SELECT COALESCE(SUM(amount), 0) as xp FROM xp_transactions WHERE user_id = $1 AND SUBSTRING(created_at, 1, 10) = $2",
        [user.id, iso]
      ),
      queryOne<{ s: string }>(
        "SELECT COALESCE(seconds_spent, 0) as s FROM daily_study_time WHERE user_id = $1 AND study_date = $2",
        [user.id, iso]
      ),
    ]);
    const sec = Number(timeRow?.s ?? 0);
    days.push({ date: iso, label, xp: Number(xpRow?.xp ?? 0) });
    weeklyStudyTime.push({
      date: iso,
      label,
      seconds: sec,
      minutes: Math.round((sec / 60) * 10) / 10,
    });
  }

  const worldMastery = await Promise.all(
    WORLDS.map(async (w) => {
      const wRow = await queryOne<{ m: string; done: string | null }>(
        "SELECT COALESCE(ROUND(AVG(mastery_score)), 0) as m, SUM(boss_passed) as done FROM lesson_progress WHERE user_id = $1 AND world_slug = $2",
        [user.id, w.slug]
      );
      return {
        world: w.shortTitle,
        mastery: Number(wRow?.m ?? 0),
        completed: Number(wRow?.done ?? 0),
        total: w.modules.length,
      };
    })
  );

  const codingAccuracy = totalSubs ? Math.round((passedSubs / totalSubs) * 100) : 0;

  const recommendations: string[] = [];
  if (lessonsCompleted === 0) {
    recommendations.push("Start with World 1 → Introduction to Python and pass the Boss Test to unlock mastery tracking.");
  }
  if (masteryRows.length > 0 && masteryRows[masteryRows.length - 1].overall_mastery < 70) {
    const w = masteryRows[masteryRows.length - 1];
    recommendations.push(`Prioritize revising "${w.topic_key}" (${w.overall_mastery}% mastery) via the Revision Center.`);
  }
  if (intTotal < 3) {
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
      totalSubmissions: totalSubs,
      avgExecutionMs,
      interviewAccuracy: intAvg,
      interviewAttempts: intTotal,
      labsPassed,
      totalLabs: DATA_LABS.length,
      projectsPassed,
      totalProjects: PROJECTS.length,
      todayStudySeconds,
      totalStudySeconds,
      dailyGoalHours: user.dailyGoalHours,
    },
    weeklyXp: days,
    weeklyStudyTime,
    worldMastery,
    strongestTopics: masteryRows.slice(0, 4),
    weakestTopics: [...masteryRows].reverse().slice(0, 4),
    recommendations,
  });
}
