import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { askMentor, getMentorStatus } from "@/lib/mentor";

const schema = z.object({
  prompt: z.string().min(2).max(4000),
  mode: z.enum(["explain", "hint", "review", "interview", "gap"]).default("explain"),
  code: z.string().max(50000).optional(),
  context: z.string().max(2000).optional(),
});

export async function GET() {
  return NextResponse.json(getMentorStatus());
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid mentor request" }, { status: 400 });
  }
  const result = await askMentor(parsed.data);
  return NextResponse.json(result);
}
