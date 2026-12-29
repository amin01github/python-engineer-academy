import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, getUserById, setSessionCookie, verifyPassword } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { ensureDailyMissions } from "@/lib/gamification";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
    }
    const row = await queryOne<{ id: string; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE email = $1",
      [parsed.data.email.trim().toLowerCase()]
    );

    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const user = await getUserById(row.id);
    if (!user) {
      return NextResponse.json({ error: "Account profile missing." }, { status: 404 });
    }
    await ensureDailyMissions(user.id);
    const { rawToken, expiresAt } = await createSession(user.id);
    await setSessionCookie(rawToken, expiresAt);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
