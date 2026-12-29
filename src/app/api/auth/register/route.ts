import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, createUserAccount, setSessionCookie } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { ensureDailyMissions } from "@/lib/gamification";

const schema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(6).max(128),
  displayName: z.string().min(2).max(60),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const existing = await queryOne(
      "SELECT id FROM users WHERE email = $1",
      [parsed.data.email.trim().toLowerCase()]
    );
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    const user = await createUserAccount(parsed.data.email, parsed.data.password, parsed.data.displayName);
    await ensureDailyMissions(user.id);
    const { rawToken, expiresAt } = await createSession(user.id);
    await setSessionCookie(rawToken, expiresAt);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
