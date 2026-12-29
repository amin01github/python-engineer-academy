import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getDb, newId } from "@/lib/db";
import { awardXp, completeMissionByType } from "@/lib/gamification";
import { INTERVIEW_QUESTIONS } from "@/data/interview-questions";

function seedStarterCards(userId: string) {
  const db = getDb();
  const count = Number(
    (db.prepare("SELECT COUNT(*) as c FROM revision_items WHERE user_id = ?").get(userId) as { c: number }).c
  );
  if (count > 0) return;
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO revision_items
      (id, user_id, item_type, item_ref, title, prompt, answer, world_slug, ease_factor, interval_days, repetitions, due_at)
     VALUES (?, ?, 'flashcard', ?, ?, ?, ?, ?, 2.5, 1, 0, ?)`
  );
  INTERVIEW_QUESTIONS.slice(0, 6).forEach((q) => {
    insert.run(newId("rev"), userId, q.slug, q.category, q.question, q.expectedAnswer, "world-7-data-engineering", now);
  });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  seedStarterCards(user.id);
  const db = getDb();
  const items = db
    .prepare("SELECT * FROM revision_items WHERE user_id = ? ORDER BY due_at ASC")
    .all(user.id);
  const weakTopics = db
    .prepare("SELECT * FROM skill_mastery WHERE user_id = ? ORDER BY overall_mastery ASC LIMIT 6")
    .all(user.id);
  const missedInterviews = db
    .prepare(
      "SELECT id, question_slug, category, score, feedback, created_at FROM interview_attempts WHERE user_id = ? AND score < 70 ORDER BY created_at DESC LIMIT 10"
    )
    .all(user.id);

  return NextResponse.json({
    items,
    dueCount: (items as { due_at: string }[]).filter((i) => i.due_at <= new Date().toISOString()).length,
    weakTopics,
    missedInterviews,
  });
}

const reviewSchema = z.object({
  itemId: z.string().min(1),
  quality: z.number().int().min(1).max(5), // SM-2 quality: 1=Again, 3=Hard, 4=Good, 5=Easy
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = reviewSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid review" }, { status: 400 });

  const db = getDb();
  const item = db
    .prepare("SELECT * FROM revision_items WHERE id = ? AND user_id = ?")
    .get(parsed.data.itemId, user.id) as
    | { id: string; ease_factor: number; interval_days: number; repetitions: number; title: string }
    | undefined;
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

  // Classic SM-2 spaced repetition algorithm
  const q = parsed.data.quality;
  let ef = Number(item.ease_factor || 2.5);
  let reps = Number(item.repetitions || 0);
  let interval = Number(item.interval_days || 1);

  if (q < 3) {
    reps = 0;
    interval = 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 6;
    else interval = Math.round(interval * ef);
    reps += 1;
  }
  ef = Math.max(1.3, Number((ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)));
  const dueAt = new Date(Date.now() + interval * 86400000).toISOString();

  db.prepare(
    "UPDATE revision_items SET ease_factor = ?, interval_days = ?, repetitions = ?, due_at = ?, last_score = ? WHERE id = ?"
  ).run(ef, interval, reps, dueAt, q * 20, item.id);

  const xp = awardXp(user.id, "revision", `${item.id}:${new Date().toISOString().slice(0, 10)}`, 20, `Reviewed card: ${item.title}`);
  completeMissionByType(user.id, "revision");

  return NextResponse.json({ ok: true, intervalDays: interval, easeFactor: ef, dueAt, xp });
}
