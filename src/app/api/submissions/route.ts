import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, newId, query, queryOne } from "@/lib/db";
import { getChallengeBySlug } from "@/data/coding-challenges";
import { getLabBySlug } from "@/data/labs";
import { getProjectBySlug } from "@/data/projects";
import {
  awardXp,
  completeMissionByType,
  enqueueRevisionItem,
  updateSkillMastery,
} from "@/lib/gamification";
import {
  checkLabGate,
  checkProjectGate,
  getPassedLabSet,
  getPassedProjectSet,
} from "@/lib/progression";

const schema = z.object({
  targetType: z.enum(["challenge", "lab", "project"]),
  targetSlug: z.string().min(1),
  code: z.string().max(100000),
  passedCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  executionMs: z.number().min(0).default(0),
  errorText: z.string().nullable().optional(),
  tests: z.array(z.any()).optional(),
  completedTasks: z.array(z.string()).optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid submission" }, { status: 400 });
  }

  const d = parsed.data;

  if (d.targetType === "lab") {
    const gate = checkLabGate(d.targetSlug, await getPassedLabSet(user.id));
    if (!gate.unlocked) {
      return NextResponse.json({ error: gate.reason, locked: true }, { status: 403 });
    }
  } else if (d.targetType === "project") {
    const gate = checkProjectGate(d.targetSlug, await getPassedProjectSet(user.id));
    if (!gate.unlocked) {
      return NextResponse.json({ error: gate.reason, locked: true }, { status: 403 });
    }
  }

  const allPassed = d.passedCount >= d.totalCount && !d.errorText;
  const status = allPassed ? "passed" : d.errorText ? "error" : "failed";
  const score = Math.round((d.passedCount / d.totalCount) * 100);
  const now = new Date().toISOString();

  await exec(
    `INSERT INTO submissions (id, user_id, target_type, target_slug, code, passed_count, total_count, execution_ms, status, error_text, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      newId("sub"),
      user.id,
      d.targetType,
      d.targetSlug,
      d.code,
      d.passedCount,
      d.totalCount,
      Math.round(d.executionMs),
      status,
      d.errorText || null,
      now,
    ]
  );

  let xpResult = null;

  if (d.targetType === "challenge") {
    const ch = getChallengeBySlug(d.targetSlug);
    if (ch) {
      await updateSkillMastery(user.id, ch.category, ch.worldSlug, "coding_score", score);
      if (allPassed) {
        await completeMissionByType(user.id, "coding", ch.slug);
        xpResult = await awardXp(user.id, "challenge", ch.slug, ch.xpReward, `Solved challenge: ${ch.title}`);
      } else {
        await enqueueRevisionItem(user.id, "coding", ch.slug, ch.title, ch.prompt, ch.explanation, ch.worldSlug);
      }
    }
  } else if (d.targetType === "lab") {
    const lab = getLabBySlug(d.targetSlug);
    const existing = await queryOne<{ attempts: number }>(
      "SELECT attempts FROM lab_progress WHERE user_id = $1 AND lab_slug = $2",
      [user.id, d.targetSlug]
    );
    await exec(
      `INSERT INTO lab_progress (user_id, lab_slug, code, score, passed, tests_json, attempts, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT(user_id, lab_slug) DO UPDATE SET
         code = EXCLUDED.code,
         score = GREATEST(lab_progress.score, EXCLUDED.score),
         passed = GREATEST(lab_progress.passed, EXCLUDED.passed),
         tests_json = EXCLUDED.tests_json,
         attempts = lab_progress.attempts + 1,
         updated_at = EXCLUDED.updated_at`,
      [
        user.id,
        d.targetSlug,
        d.code,
        score,
        allPassed ? 1 : 0,
        JSON.stringify(d.tests || []),
        Number(existing?.attempts ?? 0) + 1,
        now,
      ]
    );
    if (lab) {
      await updateSkillMastery(user.id, lab.category, "world-7-data-engineering", "coding_score", score);
      if (allPassed) {
        await completeMissionByType(user.id, "lab");
        xpResult = await awardXp(user.id, "lab", lab.slug, lab.xpReward, `Passed Data Lab: ${lab.title}`);
      }
    }
  } else if (d.targetType === "project") {
    const proj = getProjectBySlug(d.targetSlug);
    const existing = await queryOne<{ attempts: number; solution_unlocked: number }>(
      "SELECT attempts, solution_unlocked FROM project_submissions WHERE user_id = $1 AND project_slug = $2",
      [user.id, d.targetSlug]
    );
    const nextAttempts = Number(existing?.attempts ?? 0) + 1;
    const unlockSol = allPassed || nextAttempts >= 2 || Number(existing?.solution_unlocked ?? 0) === 1;
    await exec(
      `INSERT INTO project_submissions (user_id, project_slug, completed_tasks_json, code, passed, score, solution_unlocked, attempts, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT(user_id, project_slug) DO UPDATE SET
         completed_tasks_json = EXCLUDED.completed_tasks_json,
         code = EXCLUDED.code,
         passed = GREATEST(project_submissions.passed, EXCLUDED.passed),
         score = GREATEST(project_submissions.score, EXCLUDED.score),
         solution_unlocked = EXCLUDED.solution_unlocked,
         attempts = EXCLUDED.attempts,
         updated_at = EXCLUDED.updated_at`,
      [
        user.id,
        d.targetSlug,
        JSON.stringify(d.completedTasks || []),
        d.code,
        allPassed ? 1 : 0,
        score,
        unlockSol ? 1 : 0,
        nextAttempts,
        now,
      ]
    );
    if (proj && allPassed) {
      xpResult = await awardXp(user.id, "project", proj.slug, proj.xpReward, `Shipped Project: ${proj.title}`);
      await updateSkillMastery(user.id, proj.tier + " Projects", "world-7-data-engineering", "coding_score", 100);
    }
  }

  return NextResponse.json({ status, allPassed, score, xp: xpResult });
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const targetSlug = searchParams.get("targetSlug");
  const rows = targetSlug
    ? await query(
        "SELECT * FROM submissions WHERE user_id = $1 AND target_slug = $2 ORDER BY created_at DESC LIMIT 15",
        [user.id, targetSlug]
      )
    : await query(
        "SELECT * FROM submissions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25",
        [user.id]
      );
  return NextResponse.json({ submissions: rows });
}
