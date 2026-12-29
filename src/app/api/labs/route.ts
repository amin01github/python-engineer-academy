import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DATA_LABS } from "@/data/labs";
import { safeJsonParse } from "@/lib/utils";
import { checkLabGate, getPassedLabSet } from "@/lib/progression";

export async function GET() {
  const user = await getSessionUser();
  const db = getDb();
  const rows = user
    ? (db.prepare("SELECT * FROM lab_progress WHERE user_id = ?").all(user.id) as Record<string, unknown>[])
    : [];
  const map = new Map(rows.map((r) => [String(r.lab_slug), r]));
  const passedLabs = user ? getPassedLabSet(user.id) : new Set<string>();

  const labs = DATA_LABS.map((lab) => {
    const p = map.get(lab.slug);
    const gate = checkLabGate(lab.slug, passedLabs);
    return {
      ...lab,
      unlocked: gate.unlocked,
      lockReason: gate.reason,
      requiredSlug: gate.requiredSlug || null,
      starterFiles: gate.unlocked ? lab.starterFiles : {},
      starterCode: gate.unlocked ? lab.starterCode : "",
      validatorHarness: gate.unlocked ? lab.validatorHarness : "",
      solutionCode: gate.unlocked ? lab.solutionCode : "",
      progress: p
        ? {
            code: String(p.code || lab.starterCode),
            score: Number(p.score || 0),
            passed: Number(p.passed || 0) === 1,
            attempts: Number(p.attempts || 0),
            tests: safeJsonParse(p.tests_json as string, []),
          }
        : null,
    };
  });

  return NextResponse.json({ labs });
}
