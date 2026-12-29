import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { TOTAL_MODULES } from "@/data/curriculum-worlds";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";
import { todayIsoDate } from "@/lib/utils";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const today = todayIsoDate();
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [
    profiles,
    lessonAgg,
    subAgg,
    labAgg,
    projAgg,
    intAgg,
    timeTodayAgg,
    timeWeekAgg,
    timeTotalAgg,
  ] = await Promise.all([
    query<{
      id: string;
      email: string;
      role: string;
      created_at: string;
      display_name: string;
      xp: number;
      level: number;
      current_streak: number;
      longest_streak: number;
      daily_goal_hours: number;
      last_active_date: string | null;
    }>(
      `SELECT u.id, u.email, u.role, u.created_at,
              p.display_name, p.xp, p.level, p.current_streak, p.longest_streak,
              p.daily_goal_hours, p.last_active_date
       FROM users u
       JOIN user_profiles p ON p.user_id = u.id
       ORDER BY p.xp DESC, u.created_at DESC`
    ),
    query<{ user_id: string; done: string; avg_mastery: string }>(
      `SELECT user_id,
              SUM(CASE WHEN boss_passed = 1 THEN 1 ELSE 0 END) as done,
              COALESCE(ROUND(AVG(mastery_score)), 0) as avg_mastery
       FROM lesson_progress GROUP BY user_id`
    ),
    query<{ user_id: string; total: string; passed: string }>(
      `SELECT user_id, COUNT(*) as total,
              SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) as passed
       FROM submissions GROUP BY user_id`
    ),
    query<{ user_id: string; passed: string }>(
      "SELECT user_id, COUNT(*) as passed FROM lab_progress WHERE passed = 1 GROUP BY user_id"
    ),
    query<{ user_id: string; passed: string }>(
      "SELECT user_id, COUNT(*) as passed FROM project_submissions WHERE passed = 1 GROUP BY user_id"
    ),
    query<{ user_id: string; attempts: string; avg_score: string }>(
      "SELECT user_id, COUNT(*) as attempts, COALESCE(ROUND(AVG(score)), 0) as avg_score FROM interview_attempts GROUP BY user_id"
    ),
    query<{ user_id: string; seconds: string }>(
      "SELECT user_id, seconds_spent as seconds FROM daily_study_time WHERE study_date = $1",
      [today]
    ),
    query<{ user_id: string; seconds: string }>(
      "SELECT user_id, COALESCE(SUM(seconds_spent), 0) as seconds FROM daily_study_time WHERE study_date >= $1 GROUP BY user_id",
      [weekAgo]
    ),
    query<{ user_id: string; seconds: string }>(
      "SELECT user_id, COALESCE(SUM(seconds_spent), 0) as seconds FROM daily_study_time GROUP BY user_id"
    ),
  ]);

  const toMap = <T extends { user_id: string }>(rows: T[]) =>
    new Map(rows.map((r) => [r.user_id, r]));

  const lessonMap = toMap(lessonAgg);
  const subMap = toMap(subAgg);
  const labMap = toMap(labAgg);
  const projMap = toMap(projAgg);
  const intMap = toMap(intAgg);
  const timeTodayMap = toMap(timeTodayAgg);
  const timeWeekMap = toMap(timeWeekAgg);
  const timeTotalMap = toMap(timeTotalAgg);

  const learners = profiles.map((p) => {
    const l = lessonMap.get(p.id);
    const s = subMap.get(p.id);
    const totalSubs = Number(s?.total ?? 0);
    const passedSubs = Number(s?.passed ?? 0);
    const lessonsMastered = Number(l?.done ?? 0);
    const todaySeconds = Number(timeTodayMap.get(p.id)?.seconds ?? 0);
    const weekSeconds = Number(timeWeekMap.get(p.id)?.seconds ?? 0);
    const totalSeconds = Number(timeTotalMap.get(p.id)?.seconds ?? 0);
    return {
      id: p.id,
      email: p.email,
      role: p.role,
      displayName: p.display_name,
      createdAt: p.created_at,
      xp: Number(p.xp ?? 0),
      level: Number(p.level ?? 1),
      currentStreak: Number(p.current_streak ?? 0),
      longestStreak: Number(p.longest_streak ?? 0),
      dailyGoalHours: Number(p.daily_goal_hours ?? 6),
      lastActiveDate: p.last_active_date,
      lessonsMastered,
      totalModules: TOTAL_MODULES,
      completionPct: Math.round((lessonsMastered / TOTAL_MODULES) * 100),
      avgMastery: Number(l?.avg_mastery ?? 0),
      codingSubmissions: totalSubs,
      codingAccuracy: totalSubs ? Math.round((passedSubs / totalSubs) * 100) : 0,
      labsPassed: Number(labMap.get(p.id)?.passed ?? 0),
      totalLabs: DATA_LABS.length,
      projectsPassed: Number(projMap.get(p.id)?.passed ?? 0),
      totalProjects: PROJECTS.length,
      interviewAttempts: Number(intMap.get(p.id)?.attempts ?? 0),
      interviewAvgScore: Number(intMap.get(p.id)?.avg_score ?? 0),
      todaySeconds,
      weekSeconds,
      totalSeconds,
    };
  });

  const activeToday = learners.filter(
    (l) => l.todaySeconds > 0 || l.lastActiveDate === today
  ).length;
  const totalTodaySeconds = learners.reduce((s, l) => s + l.todaySeconds, 0);
  const totalLessonsMastered = learners.reduce((s, l) => s + l.lessonsMastered, 0);
  const totalXp = learners.reduce((s, l) => s + l.xp, 0);
  const codingLearners = learners.filter((l) => l.codingSubmissions > 0);
  const avgCodingAccuracy = codingLearners.length
    ? Math.round(codingLearners.reduce((s, l) => s + l.codingAccuracy, 0) / codingLearners.length)
    : 0;

  return NextResponse.json({
    summary: {
      totalLearners: learners.length,
      activeToday,
      avgTodaySeconds: learners.length ? Math.round(totalTodaySeconds / learners.length) : 0,
      totalTodaySeconds,
      totalLessonsMastered,
      totalXp,
      avgCodingAccuracy,
    },
    learners,
  });
}
