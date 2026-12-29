import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createSession, createUserAccount, setSessionCookie } from "@/lib/auth";
import { ensureDailyMissions } from "@/lib/gamification";

export async function POST() {
  try {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `learner-${suffix}@academy.local`;
    const password = crypto.randomBytes(16).toString("hex");
    const user = await createUserAccount(email, password, `Data Recruit ${suffix.slice(0, 4).toUpperCase()}`);
    await ensureDailyMissions(user.id);
    const { rawToken, expiresAt } = await createSession(user.id);
    await setSessionCookie(rawToken, expiresAt);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start guest session" },
      { status: 500 }
    );
  }
}
