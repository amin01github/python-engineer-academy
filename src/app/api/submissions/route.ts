import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, newId } from "@/lib/db";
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

  // Enforce strict sequential gates for Labs and Projects
  if (d.targetType === "lab") {
    const gate = checkLabGate(d.targetSlug, getPassedLabSet(user.id));
    if (!gate.unlocked) {
      return NextResponse.json({ error: gate.reason, locked: true }, { status: 403 });
    }
  } else if (d.targetType === "project") {
    const gate = checkProjectGate(d.targetSlug, getPassedProjectSet(user.id));
    if (!gate.unlocked) {
      return NextResponse.json({ error: gate.reason, locked: true }, { status: 403 });
    }
  }

  const allPassed = d.passedCount >= d.totalCount && !d.errorText;
  const status = allPassed ? "passed" : d.errorText ? "error" : "failed";
  const score = Math.round((d.passedCount / d.totalCount) * 100);
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO submissions (id, user_id, target_type, target_slug, code, passed_count, total_count, execution_ms, status, error_text, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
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
    now
  );

  let xpResult = null;

  if (d.targetType === "challenge") {
    const ch = getChallengeBySlug(d.targetSlug);
    if (ch) {
      updateSkillMastery(user.id, ch.category, ch.worldSlug, "coding_score", score);
      if (allPassed) {
        xpResult = awardXp(user.id, "challenge", ch.slug, ch.xpReward, `Solved challenge: ${ch.title}`);
        completeMissionByType(user.id, "coding", ch.slug);
      } else {
        enqueueRevisionItem(user.id, "coding", ch.slug, ch.title, ch.prompt, ch.explanation, ch.worldSlug);
      }
    }
  } else if (d.targetType === "lab") {
    const lab = getLabBySlug(d.targetSlug);
    const existing = db
      .prepare("SELECT score, passed, attempts FROM lab_progress WHERE user_id = ? AND lab_slug = ?")
      .get(user.id, d.targetSlug) as { score: number; passed: number; attempts: number } | undefined;
    db.prepare(
      `INSERT INTO lab_progress (user_id, lab_slug, code, score, passed, tests_json, attempts, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, lab_slug) DO UPDATE SET
         code = excluded.code,
         score = MAX(lab_progress.score, excluded.score),
         passed = MAX(lab_progress.passed, excluded.passed),
         tests_json = excluded.tests_json,
         attempts = lab_progress.attempts + 1,
         updated_at = excluded.updated_at`
    ).run(
      user.id,
      d.targetSlug,
      d.code,
      score,
      allPassed ? 1 : 0,
      JSON.stringify(d.tests || []),
      (existing?.attempts ?? 0) + 1,
      now
    );
    if (lab) {
      updateSkillMastery(user.id, lab.category, "world-7-data-engineering", "coding_score", score);
      if (allPassed) {
        xpResult = awardXp(user.id, "lab", lab.slug, lab.xpReward, `Passed Data Lab: ${lab.title}`);
        completeMissionByType(user.id, "lab");
      }
    }
  } else if (d.targetType === "project") {
    const proj = getProjectBySlug(d.targetSlug);
    const existing = db
      .prepare("SELECT attempts, solution_unlocked FROM project_submissions WHERE user_id = ? AND project_slug = ?")
      .get(user.id, d.targetSlug) as { attempts: number; solution_unlocked: number } | undefined;
    const nextAttempts = (existing?.attempts ?? 0) + 1;
    const unlockSol = allPassed || nextAttempts >= 2 || Number(existing?.solution_unlocked ?? 0) === 1;
    db.prepare(
      `INSERT INTO project_submissions (user_id, project_slug, completed_tasks_json, code, passed, score, solution_unlocked, attempts, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, project_slug) DO UPDATE SET
         completed_tasks_json = excluded.completed_tasks_json,
         code = excluded.code,
         passed = MAX(project_submissions.passed, excluded.passed),
         score = MAX(project_submissions.score, excluded.score),
         solution_unlocked = excluded.solution_unlocked,
         attempts = excluded.attempts,
         updated_at = excluded.updated_at`
    ).run(
      user.id,
      d.targetSlug,
      JSON.stringify(d.completedTasks || []),
      d.code,
      allPassed ? 1 : 0,
      score,
      unlockSol ? 1 : 0,
      nextAttempts,
      now
    );
    if (proj && allPassed) {
      xpResult = awardXp(user.id, "project", proj.slug, proj.xpReward, `Shipped Project: ${proj.title}`);
      updateSkillMastery(user.id, proj.tier + " Projects", "world-7-data-engineering", "coding_score", 100);
    }
  }

  return NextResponse.json({ status, allPassed, score, xp: xpResult });
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const targetSlug = searchParams.get("targetSlug");
  const db = getDb();
  const rows = targetSlug
    ? db
        .prepare("SELECT * FROM submissions WHERE user_id = ? AND target_slug = ? ORDER BY created_at DESC LIMIT 15")
        .all(user.id, targetSlug)
    : db
        .prepare("SELECT * FROM submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT 25")
        .all(user.id);
  return NextResponse.json({ submissions: rows });
}
