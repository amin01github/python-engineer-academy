import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { WORLDS } from "@/data/curriculum-worlds";
import { safeJsonParse } from "@/lib/utils";
import { checkModuleGate, checkWorldGate, getPassedLessonSet } from "@/lib/progression";

export async function GET() {
  const user = await getSessionUser();
  const db = getDb();

  const progressRows = user
    ? (db
        .prepare("SELECT * FROM lesson_progress WHERE user_id = ?")
        .all(user.id) as Record<string, unknown>[])
    : [];

  const progressMap = new Map(progressRows.map((r) => [String(r.lesson_slug), r]));
  const passedSet = user ? getPassedLessonSet(user.id) : new Set<string>();

  const worlds = WORLDS.map((w) => {
    const masteredCount = w.modules.filter((m) => passedSet.has(m.slug)).length;
    const worldGate = checkWorldGate(w.slug, passedSet);

    const modules = w.modules.map((m) => {
      const p = progressMap.get(m.slug);
      const bossPassed = passedSet.has(m.slug);
      const completedSteps = safeJsonParse<string[]>(p?.completed_steps_json as string | undefined, []);
      const masteryScore = Number(p?.mastery_score ?? 0);
      const modGate = checkModuleGate(m.slug, passedSet);

      return {
        ...m,
        unlocked: modGate.unlocked,
        lockReason: modGate.reason,
        requiredSlug: modGate.requiredSlug || null,
        bossPassed,
        masteryScore,
        completedStepsCount: completedSteps.length,
        inProgress: completedSteps.length > 0 && !bossPassed,
      };
    });

    return {
      slug: w.slug,
      orderIndex: w.orderIndex,
      title: w.title,
      shortTitle: w.shortTitle,
      subtitle: w.subtitle,
      accent: w.accent,
      icon: w.icon,
      bossXp: w.bossXp,
      unlocked: worldGate.unlocked,
      unlockRequirement: worldGate.reason,
      requiredSlug: worldGate.requiredSlug || null,
      masteredCount,
      totalModules: w.modules.length,
      progressPct: Math.round((masteredCount / w.modules.length) * 100),
      modules,
    };
  });

  return NextResponse.json({ worlds });
}
