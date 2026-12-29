import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, newId } from "@/lib/db";

const schema = z.object({
  id: z.string().optional(),
  title: z.string().min(1).max(80),
  code: z.string().max(100000),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getDb();
  const snippets = db
    .prepare("SELECT id, title, code, updated_at FROM saved_snippets WHERE user_id = ? ORDER BY updated_at DESC")
    .all(user.id);
  return NextResponse.json({ snippets });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid snippet" }, { status: 400 });
  const db = getDb();
  const id = parsed.data.id || newId("snp");
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO saved_snippets (id, user_id, title, code, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, code = excluded.code, updated_at = excluded.updated_at
     WHERE saved_snippets.user_id = excluded.user_id`
  ).run(id, user.id, parsed.data.title, parsed.data.code, now);
  return NextResponse.json({ id, title: parsed.data.title, updated_at: now });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  getDb().prepare("DELETE FROM saved_snippets WHERE id = ? AND user_id = ?").run(id, user.id);
  return NextResponse.json({ ok: true });
}
