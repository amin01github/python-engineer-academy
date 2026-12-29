import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, query } from "@/lib/db";
import { PROJECTS, getProjectBySlug } from "@/data/projects";
import { safeJsonParse } from "@/lib/utils";
import { checkProjectGate, getPassedProjectSet } from "@/lib/progression";

export async function GET() {
  const user = await getSessionUser();
  const rows = user
    ? await query("SELECT * FROM project_submissions WHERE user_id = $1", [user.id])
    : [];
  const map = new Map(rows.map((r) => [String(r.project_slug), r]));
  const passedProjects = user ? await getPassedProjectSet(user.id) : new Set<string>();

  const projects = PROJECTS.map((proj) => {
    const p = map.get(proj.slug);
    const gate = checkProjectGate(proj.slug, passedProjects);
    const unlockedSol = gate.unlocked && (p ? Number(p.solution_unlocked || 0) === 1 : false);
    return {
      ...proj,
      unlocked: gate.unlocked,
      lockReason: gate.reason,
      requiredSlug: gate.requiredSlug || null,
      starterCode: gate.unlocked ? proj.starterCode : "",
      testHarness: gate.unlocked ? proj.testHarness : "",
      solutionCode: unlockedSol ? proj.solutionCode : "",
      solutionLocked: !unlockedSol,
      progress: p
        ? {
            completedTasks: safeJsonParse<string[]>(p.completed_tasks_json as string, []),
            code: String(p.code || proj.starterCode),
            passed: Number(p.passed || 0) === 1,
            score: Number(p.score || 0),
            attempts: Number(p.attempts || 0),
            solutionUnlocked: unlockedSol,
          }
        : null,
    };
  });

  return NextResponse.json({ projects });
}

const unlockSchema = z.object({
  projectSlug: z.string().min(1),
  action: z.enum(["unlock_solution", "save_tasks"]),
  completedTasks: z.array(z.string()).optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = unlockSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const proj = getProjectBySlug(parsed.data.projectSlug);
  if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const gate = checkProjectGate(proj.slug, await getPassedProjectSet(user.id));
  if (!gate.unlocked) {
    return NextResponse.json({ error: gate.reason, locked: true }, { status: 403 });
  }

  const now = new Date().toISOString();

  if (parsed.data.action === "unlock_solution") {
    await exec(
      `INSERT INTO project_submissions (user_id, project_slug, code, solution_unlocked, updated_at)
       VALUES ($1, $2, $3, 1, $4)
       ON CONFLICT(user_id, project_slug) DO UPDATE SET solution_unlocked = 1, updated_at = EXCLUDED.updated_at`,
      [user.id, proj.slug, proj.starterCode, now]
    );
    return NextResponse.json({ solutionCode: proj.solutionCode });
  }

  await exec(
    `INSERT INTO project_submissions (user_id, project_slug, completed_tasks_json, code, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT(user_id, project_slug) DO UPDATE SET completed_tasks_json = EXCLUDED.completed_tasks_json, updated_at = EXCLUDED.updated_at`,
    [user.id, proj.slug, JSON.stringify(parsed.data.completedTasks || []), proj.starterCode, now]
  );
  return NextResponse.json({ ok: true });
}
