import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, queryOne } from "@/lib/db";
import { todayIsoDate } from "@/lib/utils";

const schema = z.object({
  seconds: z.number().int().min(1).max(120),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid seconds payload" }, { status: 400 });
  }

  const today = todayIsoDate();
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();

  const existing = await queryOne<{ seconds_spent: number; last_heartbeat_at: string }>(
    "SELECT seconds_spent, last_heartbeat_at FROM daily_study_time WHERE user_id = $1 AND study_date = $2",
    [user.id, today]
  );

  let addSeconds = parsed.data.seconds;
  if (existing?.last_heartbeat_at) {
    const elapsedSec = Math.floor(
      (nowDate.getTime() - new Date(existing.last_heartbeat_at).getTime()) / 1000
    );
    // Anti-spam / anti-spoof guard: ignore duplicate bursts < 5s apart, cap to real elapsed time + small jitter.
    if (elapsedSec < 5) {
      return NextResponse.json({
        todaySeconds: Number(existing.seconds_spent),
        dailyGoalHours: user.dailyGoalHours,
        ignored: true,
      });
    }
    addSeconds = Math.min(addSeconds, Math.max(5, Math.min(elapsedSec + 5, 120)));
  }

  await exec(
    `INSERT INTO daily_study_time (user_id, study_date, seconds_spent, last_heartbeat_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, study_date) DO UPDATE SET
       seconds_spent = daily_study_time.seconds_spent + EXCLUDED.seconds_spent,
       last_heartbeat_at = EXCLUDED.last_heartbeat_at`,
    [user.id, today, addSeconds, nowIso]
  );

  const updated = await queryOne<{ seconds_spent: number }>(
    "SELECT seconds_spent FROM daily_study_time WHERE user_id = $1 AND study_date = $2",
    [user.id, today]
  );

  return NextResponse.json({
    todaySeconds: Number(updated?.seconds_spent ?? addSeconds),
    dailyGoalHours: user.dailyGoalHours,
  });
}
