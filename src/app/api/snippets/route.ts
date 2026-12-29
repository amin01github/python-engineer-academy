import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, newId, query } from "@/lib/db";

const schema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(80),
  code: z.string().max(100000),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const snippets = await query(
    "SELECT id, title, code, updated_at FROM saved_snippets WHERE user_id = $1 ORDER BY updated_at DESC",
    [user.id]
  );
  return NextResponse.json({ snippets });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid snippet" }, { status: 400 });
  const id = parsed.data.id || newId("snp");
  const now = new Date().toISOString();
  await exec(
    `INSERT INTO saved_snippets (id, user_id, title, code, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT(id) DO UPDATE SET title = EXCLUDED.title, code = EXCLUDED.code, updated_at = EXCLUDED.updated_at
     WHERE saved_snippets.user_id = EXCLUDED.user_id`,
    [id, user.id, parsed.data.title, parsed.data.code, now]
  );
  return NextResponse.json({ id, title: parsed.data.title, updated_at: now });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await exec("DELETE FROM saved_snippets WHERE id = $1 AND user_id = $2", [id, user.id]);
  return NextResponse.json({ ok: true });
}
