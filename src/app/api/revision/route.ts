import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, newId, query, queryOne } from "@/lib/db";
import { awardXp, completeMissionByType } from "@/lib/gamification";
import { INTERVIEW_QUESTIONS } from "@/data/interview-questions";

async function seedStarterCards(userId: string) {
  const row = await queryOne<{ c: string }>(
    "SELECT COUNT(*) as c FROM revision_items WHERE user_id = $1",
    [userId]
  );
  if (Number(row?.c ?? 0) > 0) return;
  const now = new Date().toISOString();
  for (const q of INTERVIEW_QUESTIONS.slice(0, 6)) {
    await exec(
      `INSERT INTO revision_items
        (id, user_id, item_type, item_ref, title, prompt, answer, world_slug, ease_factor, interval_days, repetitions, due_at)
       VALUES ($1, $2, 'flashcard', $3, $4, $5, $6, 'world-7-data-engineering', 2.5, 1, 0, $7)
       ON CONFLICT (user_id, item_type, item_ref) DO NOTHING`,
      [newId("rev"), userId, q.slug, q.category, q.question, q.expectedAnswer, now]
    );
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await seedStarterCards(user.id);
  const [items, weakTopics, missedInterviews] = await Promise.all([
    query<{ due_at: string }>("SELECT * FROM revision_items WHERE user_id = $1 ORDER BY due_at ASC", [user.id]),
    query("SELECT * FROM skill_mastery WHERE user_id = $1 ORDER BY overall_mastery ASC LIMIT 6", [user.id]),
    query(
      "SELECT id, question_slug, category, score, feedback, created_at FROM interview_attempts WHERE user_id = $1 AND score < 70 ORDER BY created_at DESC LIMIT 10",
      [user.id]
    ),
  ]);

  return NextResponse.json({
    items,
    dueCount: items.filter((i) => i.due_at <= new Date().toISOString()).length,
    weakTopics,
    missedInterviews,
  });
}

const reviewSchema = z.object({
  itemId: z.string().min(1),
  quality: z.number().int().min(1).max(5),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = reviewSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid review" }, { status: 400 });

  const item = await queryOne<{
    id: string;
    ease_factor: number;
    interval_days: number;
    repetitions: number;
    title: string;
  }>(
    "SELECT id, ease_factor, interval_days, repetitions, title FROM revision_items WHERE id = $1 AND user_id = $2",
    [parsed.data.itemId, user.id]
  );
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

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

  await exec(
    "UPDATE revision_items SET ease_factor = $1, interval_days = $2, repetitions = $3, due_at = $4, last_score = $5 WHERE id = $6",
    [ef, interval, reps, dueAt, q * 20, item.id]
  );

  await completeMissionByType(user.id, "revision");
  const xp = await awardXp(
    user.id,
    "revision",
    `${item.id}:${new Date().toISOString().slice(0, 10)}`,
    20,
    `Reviewed card: ${item.title}`
  );

  return NextResponse.json({ ok: true, intervalDays: interval, easeFactor: ef, dueAt, xp });
}
