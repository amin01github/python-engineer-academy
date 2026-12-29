import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { ACHIEVEMENTS, ensureDailyMissions } from "@/lib/gamification";
import { TOTAL_MODULES, WORLDS } from "@/data/curriculum-worlds";
import { CODING_CHALLENGES } from "@/data/coding-challenges";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";
import { todayIsoDate } from "@/lib/utils";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [
    missions,
    lessonsMasteredR,
    challengesSolvedR,
    labsPassedR,
    projectsPassedR,
    revisionDueR,
    recentXp,
    unlockedAchRows,
    weakestTopics,
    passedLessons,
    todayStudyR,
    totalStudyR,
  ] = await Promise.all([
    ensureDailyMissions(user.id),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = $1 AND boss_passed = 1", [user.id]),
    queryOne<{ c: string }>(
      "SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = $1 AND target_type = 'challenge' AND status = 'passed'",
      [user.id]
    ),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = $1 AND passed = 1", [user.id]),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = $1 AND passed = 1", [user.id]),
    queryOne<{ c: string }>("SELECT COUNT(*) as c FROM revision_items WHERE user_id = $1 AND due_at <= $2", [
      user.id,
      new Date().toISOString(),
    ]),
    query("SELECT id, source_type, amount, reason, created_at FROM xp_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8", [user.id]),
    query<{ achievement_slug: string; unlocked_at: string }>(
      "SELECT achievement_slug, unlocked_at FROM user_achievements WHERE user_id = $1",
      [user.id]
    ),
    query("SELECT topic_key, world_slug, overall_mastery FROM skill_mastery WHERE user_id = $1 ORDER BY overall_mastery ASC LIMIT 4", [user.id]),
    query<{ lesson_slug: string }>("SELECT lesson_slug FROM lesson_progress WHERE user_id = $1 AND boss_passed = 1", [user.id]),
    queryOne<{ s: string }>("SELECT COALESCE(seconds_spent, 0) as s FROM daily_study_time WHERE user_id = $1 AND study_date = $2", [user.id, todayIsoDate()]),
    queryOne<{ s: string }>("SELECT COALESCE(SUM(seconds_spent), 0) as s FROM daily_study_time WHERE user_id = $1", [user.id]),
  ]);

  const unlockedMap = new Map(unlockedAchRows.map((r) => [r.achievement_slug, r.unlocked_at]));
  const passedSet = new Set(passedLessons.map((r) => r.lesson_slug));

  let resumeModule = {
    worldSlug: WORLDS[0].slug,
    worldTitle: WORLDS[0].shortTitle,
    moduleSlug: WORLDS[0].modules[0].slug,
    title: WORLDS[0].modules[0].title,
  };
  for (const w of WORLDS) {
    const nextMod = w.modules.find((m) => !passedSet.has(m.slug));
    if (nextMod) {
      resumeModule = {
        worldSlug: w.slug,
        worldTitle: w.shortTitle,
        moduleSlug: nextMod.slug,
        title: nextMod.title,
      };
      break;
    }
  }

  return NextResponse.json({
    user,
    counts: {
      lessonsMastered: Number(lessonsMasteredR?.c ?? 0),
      totalModules: TOTAL_MODULES,
      challengesSolved: Number(challengesSolvedR?.c ?? 0),
      totalChallenges: CODING_CHALLENGES.length,
      labsPassed: Number(labsPassedR?.c ?? 0),
      totalLabs: DATA_LABS.length,
      projectsPassed: Number(projectsPassedR?.c ?? 0),
      totalProjects: PROJECTS.length,
      revisionDue: Number(revisionDueR?.c ?? 0),
      todayStudySeconds: Number(todayStudyR?.s ?? 0),
      totalStudySeconds: Number(totalStudyR?.s ?? 0),
    },
    resumeModule,
    missions,
    recentXp,
    weakestTopics,
    achievements: ACHIEVEMENTS.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.slug),
      unlockedAt: unlockedMap.get(a.slug) || null,
    })),
  });
}
