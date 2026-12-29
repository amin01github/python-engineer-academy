import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ACHIEVEMENTS, ensureDailyMissions } from "@/lib/gamification";
import { TOTAL_MODULES, WORLDS } from "@/data/curriculum-worlds";
import { CODING_CHALLENGES } from "@/data/coding-challenges";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const missions = ensureDailyMissions(user.id);

  const lessonsMastered = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = ? AND boss_passed = 1")
        .get(user.id) as { c: number }
    ).c
  );
  const challengesSolved = Number(
    (
      db
        .prepare(
          "SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = ? AND target_type = 'challenge' AND status = 'passed'"
        )
        .get(user.id) as { c: number }
    ).c
  );
  const labsPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = ? AND passed = 1")
        .get(user.id) as { c: number }
    ).c
  );
  const projectsPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = ? AND passed = 1")
        .get(user.id) as { c: number }
    ).c
  );
  const revisionDue = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM revision_items WHERE user_id = ? AND due_at <= ?")
        .get(user.id, new Date().toISOString()) as { c: number }
    ).c
  );

  const recentXp = db
    .prepare(
      "SELECT id, source_type, amount, reason, created_at FROM xp_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 8"
    )
    .all(user.id);

  const unlockedAchRows = db
    .prepare("SELECT achievement_slug, unlocked_at FROM user_achievements WHERE user_id = ?")
    .all(user.id) as { achievement_slug: string; unlocked_at: string }[];
  const unlockedMap = new Map(unlockedAchRows.map((r) => [r.achievement_slug, r.unlocked_at]));

  const weakestTopics = db
    .prepare(
      "SELECT topic_key, world_slug, overall_mastery FROM skill_mastery WHERE user_id = ? ORDER BY overall_mastery ASC LIMIT 4"
    )
    .all(user.id);

  const passedLessons = db
    .prepare("SELECT lesson_slug FROM lesson_progress WHERE user_id = ? AND boss_passed = 1")
    .all(user.id) as { lesson_slug: string }[];
  const passedSet = new Set(passedLessons.map((r) => r.lesson_slug));

  let resumeModule = { worldSlug: WORLDS[0].slug, worldTitle: WORLDS[0].shortTitle, moduleSlug: WORLDS[0].modules[0].slug, title: WORLDS[0].modules[0].title };
  for (const w of WORLDS) {
    const nextMod = w.modules.find((m) => !passedSet.has(m.slug));
    if (nextMod) {
      resumeModule = { worldSlug: w.slug, worldTitle: w.shortTitle, moduleSlug: nextMod.slug, title: nextMod.title };
      break;
    }
  }

  return NextResponse.json({
    user,
    counts: {
      lessonsMastered,
      totalModules: TOTAL_MODULES,
      challengesSolved,
      totalChallenges: CODING_CHALLENGES.length,
      labsPassed,
      totalLabs: DATA_LABS.length,
      projectsPassed,
      totalProjects: PROJECTS.length,
      revisionDue,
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
