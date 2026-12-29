import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getLessonForModule } from "@/data/lessons-deep";
import { WORLDS } from "@/data/curriculum-worlds";
import { safeJsonParse } from "@/lib/utils";
import { checkModuleGate, getPassedLessonSet } from "@/lib/progression";

export async function GET(
  _req: Request,
  context: { params: Promise<{ moduleSlug: string }> }
) {
  const { moduleSlug } = await context.params;
  const lesson = getLessonForModule(moduleSlug);
  if (!lesson) {
    return NextResponse.json({ error: "Module not found" }, { status: 404 });
  }

  const world = WORLDS.find((w) => w.slug === lesson.worldSlug)!;
  const modIdx = world.modules.findIndex((m) => m.slug === moduleSlug);
  const nextModule = modIdx >= 0 && modIdx < world.modules.length - 1 ? world.modules[modIdx + 1] : null;
  const prevModule = modIdx > 0 ? world.modules[modIdx - 1] : null;

  const user = await getSessionUser();
  let progress = {
    completedSteps: [] as string[],
    easyPassed: false,
    mediumPassed: false,
    hardPassed: false,
    debugPassed: false,
    explainText: "",
    explainScore: 0,
    bossScore: 0,
    bossPassed: false,
    masteryScore: 0,
  };

  const passedSet = user ? getPassedLessonSet(user.id) : new Set<string>();
  const gate = checkModuleGate(moduleSlug, passedSet);

  if (user) {
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM lesson_progress WHERE user_id = ? AND lesson_slug = ?")
      .get(user.id, moduleSlug) as Record<string, unknown> | undefined;

    if (row) {
      progress = {
        completedSteps: safeJsonParse<string[]>(row.completed_steps_json as string, []),
        easyPassed: Number(row.easy_passed) === 1,
        mediumPassed: Number(row.medium_passed) === 1,
        hardPassed: Number(row.hard_passed) === 1,
        debugPassed: Number(row.debug_passed) === 1,
        explainText: String(row.explain_text || ""),
        explainScore: Number(row.explain_score || 0),
        bossScore: Number(row.boss_score || 0),
        bossPassed: Number(row.boss_passed) === 1,
        masteryScore: Number(row.mastery_score || 0),
      };
    }
  }

  // If strictly locked, redact lesson content so it cannot be bypassed by calling the API directly.
  if (!gate.unlocked) {
    return NextResponse.json({
      lesson: null,
      lessonMeta: {
        slug: lesson.slug,
        title: lesson.title,
        subtitle: lesson.subtitle,
      },
      world: { slug: world.slug, title: world.title, shortTitle: world.shortTitle, accent: world.accent },
      prevModule: prevModule ? { slug: prevModule.slug, title: prevModule.title } : null,
      nextModule: null,
      progress,
      locked: true,
      lockReason: gate.reason,
      requiredSlug: gate.requiredSlug || null,
      requiredTitle: gate.requiredTitle || null,
    });
  }

  return NextResponse.json({
    lesson,
    world: { slug: world.slug, title: world.title, shortTitle: world.shortTitle, accent: world.accent },
    prevModule: prevModule ? { slug: prevModule.slug, title: prevModule.title } : null,
    nextModule: nextModule ? { slug: nextModule.slug, title: nextModule.title } : null,
    progress,
    locked: false,
    lockReason: "",
    requiredSlug: null,
    requiredTitle: null,
  });
}
