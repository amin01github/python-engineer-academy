import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, newId, queryOne } from "@/lib/db";
import { getLessonForModule } from "@/data/lessons-deep";
import { evaluateAnswerDeterministic } from "@/lib/mentor";
import {
  awardXp,
  completeMissionByType,
  enqueueRevisionItem,
  updateSkillMastery,
} from "@/lib/gamification";
import { safeJsonParse } from "@/lib/utils";
import {
  checkModuleGate,
  getPassedLessonSet,
  isLessonStepUnlocked,
} from "@/lib/progression";

const schema = z.object({
  moduleSlug: z.string().min(1),
  action: z.enum(["complete_step", "complete_challenge", "complete_debug", "submit_explain", "submit_boss"]),
  stepId: z.enum(["story", "understand", "visualize", "code", "experiment", "interview"]).optional(),
  tier: z.enum(["easy", "medium", "hard"]).optional(),
  passed: z.boolean().optional(),
  code: z.string().optional(),
  explainText: z.string().optional(),
  bossAnswers: z.array(z.number().int()).optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid payload" }, { status: 400 });
  }

  const { moduleSlug, action, stepId, tier, passed, code, explainText, bossAnswers } = parsed.data;
  const lesson = getLessonForModule(moduleSlug);
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const passedSet = await getPassedLessonSet(user.id);
  const modGate = checkModuleGate(moduleSlug, passedSet);
  if (!modGate.unlocked) {
    return NextResponse.json(
      { error: modGate.reason, locked: true, requiredSlug: modGate.requiredSlug },
      { status: 403 }
    );
  }

  const now = new Date().toISOString();
  const existing = await queryOne(
    "SELECT * FROM lesson_progress WHERE user_id = $1 AND lesson_slug = $2",
    [user.id, moduleSlug]
  );

  const completedSteps = new Set<string>(
    safeJsonParse<string[]>(existing?.completed_steps_json as string | undefined, [])
  );
  let easyPassed = Number(existing?.easy_passed ?? 0) === 1;
  let mediumPassed = Number(existing?.medium_passed ?? 0) === 1;
  let hardPassed = Number(existing?.hard_passed ?? 0) === 1;
  let debugPassed = Number(existing?.debug_passed ?? 0) === 1;
  let savedExplain = String(existing?.explain_text ?? "");
  let explainScore = Number(existing?.explain_score ?? 0);
  let bossScore = Number(existing?.boss_score ?? 0);
  let bossPassed = Number(existing?.boss_passed ?? 0) === 1;

  const snapshot = {
    completedSteps: Array.from(completedSteps),
    easyPassed,
    mediumPassed,
    hardPassed,
    debugPassed,
    explainScore,
    bossPassed,
  };

  const requiredStep =
    action === "complete_step" && stepId
      ? stepId
      : action === "complete_challenge"
        ? "challenge"
        : action === "complete_debug"
          ? "debug"
          : action === "submit_explain"
            ? "explain"
            : "boss";

  if (!isLessonStepUnlocked(requiredStep, snapshot)) {
    return NextResponse.json(
      { error: `Stage locked: complete all earlier steps before "${requiredStep}".`, locked: true },
      { status: 403 }
    );
  }

  if (action === "complete_challenge" && tier) {
    if (tier === "medium" && !easyPassed) {
      return NextResponse.json({ error: "Pass the Easy challenge before attempting Medium." }, { status: 403 });
    }
    if (tier === "hard" && !(easyPassed && mediumPassed)) {
      return NextResponse.json({ error: "Pass Easy and Medium challenges before attempting Hard." }, { status: 403 });
    }
  }

  let feedback: Record<string, unknown> = {};
  let xpPending: { type: string; id: string; amount: number; reason: string; missionType?: string } | null = null;

  if (action === "complete_step" && stepId) {
    completedSteps.add(stepId);
    feedback = { ok: true, stepId };
  } else if (action === "complete_challenge" && tier) {
    if (passed) {
      if (tier === "easy") easyPassed = true;
      if (tier === "medium") mediumPassed = true;
      if (tier === "hard") hardPassed = true;
      if (easyPassed && mediumPassed && hardPassed) {
        completedSteps.add("challenge");
      }
      await exec(
        `INSERT INTO submissions (id, user_id, target_type, target_slug, code, passed_count, total_count, execution_ms, status, created_at)
         VALUES ($1, $2, 'lesson_exercise', $3, $4, 1, 1, 0, 'passed', $5)`,
        [newId("sub"), user.id, `${moduleSlug}:${tier}`, code || "", now]
      );
      const pts = tier === "hard" ? 60 : tier === "medium" ? 40 : 25;
      xpPending = { type: "lesson_challenge", id: `${moduleSlug}:${tier}`, amount: pts, reason: `Solved ${tier} challenge in ${lesson.title}` };
      await updateSkillMastery(user.id, lesson.title, lesson.worldSlug, "coding_score", tier === "hard" ? 100 : tier === "medium" ? 80 : 65);
      feedback = { ok: true, tier };
    } else {
      feedback = { ok: false, tier };
    }
  } else if (action === "complete_debug") {
    if (passed) {
      debugPassed = true;
      completedSteps.add("debug");
      await exec(
        `INSERT INTO submissions (id, user_id, target_type, target_slug, code, passed_count, total_count, execution_ms, status, created_at)
         VALUES ($1, $2, 'debug', $3, $4, 1, 1, 0, 'passed', $5)`,
        [newId("sub"), user.id, moduleSlug, code || "", now]
      );
      xpPending = { type: "lesson_debug", id: moduleSlug, amount: 75, reason: `Debugged broken script in ${lesson.title}`, missionType: "debug" };
      feedback = { ok: true };
    } else {
      feedback = { ok: false };
    }
  } else if (action === "submit_explain") {
    const evalRes = evaluateAnswerDeterministic(
      explainText || "",
      lesson.explainPrompt.keyConcepts,
      [lesson.explainPrompt.sampleStrongExplanation]
    );
    savedExplain = explainText || "";
    explainScore = Math.max(explainScore, evalRes.score);
    if (evalRes.score >= 55) {
      completedSteps.add("explain");
      xpPending = { type: "lesson_explain", id: moduleSlug, amount: 40, reason: `Explained ${lesson.title} clearly` };
    }
    feedback = { evaluation: evalRes };
  } else if (action === "submit_boss") {
    const answers = bossAnswers || [];
    let correct = 0;
    const details = lesson.bossTest.map((q, idx) => {
      const chosen = answers[idx] ?? -1;
      const isRight = chosen === q.correctIndex;
      if (isRight) correct += 1;
      return { id: q.id, chosen, correctIndex: q.correctIndex, isRight, explanation: q.explanation };
    });
    const score = Math.round((correct / Math.max(1, lesson.bossTest.length)) * 100);
    bossScore = Math.max(bossScore, score);
    const passedBoss = score >= 70;
    if (passedBoss) {
      bossPassed = true;
      completedSteps.add("boss");
      xpPending = { type: "lesson_boss", id: moduleSlug, amount: 100, reason: `Passed Boss Test: ${lesson.title}`, missionType: "lesson" };
      await enqueueRevisionItem(
        user.id,
        "flashcard",
        moduleSlug,
        lesson.title,
        lesson.explainPrompt.question,
        lesson.revisionNotes.join(" • "),
        lesson.worldSlug
      );
    }
    await updateSkillMastery(user.id, lesson.title, lesson.worldSlug, "lesson_score", score);
    feedback = { score, correct, total: lesson.bossTest.length, passed: passedBoss, details };
  }

  const challengeScore =
    (easyPassed ? 30 : 0) + (mediumPassed ? 35 : 0) + (hardPassed ? 35 : 0);
  const masteryScore = Math.min(
    100,
    Math.round(
      challengeScore * 0.35 +
        (debugPassed ? 100 : 0) * 0.2 +
        explainScore * 0.15 +
        bossScore * 0.3
    )
  );

  await exec(
    `INSERT INTO lesson_progress
      (user_id, lesson_slug, world_slug, completed_steps_json, easy_passed, medium_passed, hard_passed, debug_passed, explain_text, explain_score, boss_score, boss_passed, mastery_score, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     ON CONFLICT(user_id, lesson_slug) DO UPDATE SET
       completed_steps_json = EXCLUDED.completed_steps_json,
       easy_passed = EXCLUDED.easy_passed,
       medium_passed = EXCLUDED.medium_passed,
       hard_passed = EXCLUDED.hard_passed,
       debug_passed = EXCLUDED.debug_passed,
       explain_text = EXCLUDED.explain_text,
       explain_score = EXCLUDED.explain_score,
       boss_score = EXCLUDED.boss_score,
       boss_passed = EXCLUDED.boss_passed,
       mastery_score = EXCLUDED.mastery_score,
       updated_at = EXCLUDED.updated_at`,
    [
      user.id,
      moduleSlug,
      lesson.worldSlug,
      JSON.stringify(Array.from(completedSteps)),
      easyPassed ? 1 : 0,
      mediumPassed ? 1 : 0,
      hardPassed ? 1 : 0,
      debugPassed ? 1 : 0,
      savedExplain,
      explainScore,
      bossScore,
      bossPassed ? 1 : 0,
      masteryScore,
      now,
    ]
  );

  let xpResult = null;
  if (xpPending) {
    if (xpPending.missionType) {
      await completeMissionByType(user.id, xpPending.missionType);
    }
    xpResult = await awardXp(user.id, xpPending.type, xpPending.id, xpPending.amount, xpPending.reason);
  }

  return NextResponse.json({
    progress: {
      completedSteps: Array.from(completedSteps),
      easyPassed,
      mediumPassed,
      hardPassed,
      debugPassed,
      explainText: savedExplain,
      explainScore,
      bossScore,
      bossPassed,
      masteryScore,
    },
    feedback,
    xp: xpResult,
  });
}
