import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { ensureDailyMissions } from "@/lib/gamification";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const missions = await ensureDailyMissions(user.id);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const weeklyRow = await queryOne<{ total: string }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM xp_transactions WHERE user_id = $1 AND created_at >= $2",
    [user.id, weekAgo]
  );
  const weeklyXp = Number(weeklyRow?.total ?? 0);
  return NextResponse.json({
    missions,
    weeklyChallenge: {
      title: "Production Readiness Sprint",
      description: "Earn 1,000 verified XP this week across lessons, Coding Arena, labs, and interviews.",
      currentXp: weeklyXp,
      targetXp: 1000,
      completed: weeklyXp >= 1000,
    },
    streak: {
      current: user.currentStreak,
      longest: user.longestStreak,
    },
  });
}
