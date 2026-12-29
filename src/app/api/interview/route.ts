import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { exec, newId, query } from "@/lib/db";
import { INTERVIEW_QUESTIONS, getInterviewQuestionBySlug } from "@/data/interview-questions";
import { evaluateAnswerDeterministic } from "@/lib/mentor";
import {
  awardXp,
  completeMissionByType,
  enqueueRevisionItem,
  updateSkillMastery,
} from "@/lib/gamification";

const postSchema = z.object({
  questionSlug: z.string().min(1),
  mode: z.enum(["quick", "technical", "experienced"]).default("quick"),
  sessionId: z.string().default("practice"),
  answerText: z.string().min(3, "Please provide a substantive answer before evaluating.").max(8000),
});

export async function GET(req: Request) {
  const user = await getSessionUser();
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("mode");
  const category = searchParams.get("category");

  let questions = INTERVIEW_QUESTIONS;
  if (mode && ["quick", "technical", "experienced"].includes(mode)) {
    questions = questions.filter((q) => q.modes.includes(mode as "quick" | "technical" | "experienced"));
  }
  if (category && category !== "all") {
    questions = questions.filter((q) => q.category === category);
  }

  const attempts = user
    ? await query(
        "SELECT id, mode, question_slug, category, score, feedback, created_at FROM interview_attempts WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30",
        [user.id]
      )
    : [];

  return NextResponse.json({ questions, attempts });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = postSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid request" }, { status: 400 });
  }
  const { questionSlug, mode, sessionId, answerText } = parsed.data;
  const q = getInterviewQuestionBySlug(questionSlug);
  if (!q) return NextResponse.json({ error: "Interview question not found" }, { status: 404 });

  const evaluation = evaluateAnswerDeterministic(answerText, q.rubricKeywords, q.seniorSignals);
  const now = new Date().toISOString();

  await exec(
    `INSERT INTO interview_attempts
      (id, user_id, session_id, mode, question_slug, category, answer_text, score, breakdown_json, feedback, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      newId("iva"),
      user.id,
      sessionId,
      mode,
      q.slug,
      q.category,
      answerText,
      evaluation.score,
      JSON.stringify(evaluation.breakdown),
      evaluation.feedback,
      now,
    ]
  );

  await updateSkillMastery(user.id, q.category, "world-7-data-engineering", "interview_score", evaluation.score);

  let xpResult = null;
  if (evaluation.score >= 65) {
    await completeMissionByType(user.id, "interview", q.slug);
    xpResult = await awardXp(
      user.id,
      "interview",
      q.slug,
      q.xpReward,
      `Passed Interview Question: ${q.category} (${evaluation.score}%)`
    );
  } else {
    await enqueueRevisionItem(
      user.id,
      "interview",
      q.slug,
      `${q.category}: ${q.difficulty}`,
      q.question,
      q.expectedAnswer,
      "world-7-data-engineering"
    );
  }

  return NextResponse.json({
    evaluation,
    modelAnswer: q.expectedAnswer,
    explanation: q.explanation,
    seniorSignals: q.seniorSignals,
    commonMistakes: q.commonMistakes,
    followUps: q.followUps,
    codeExample: q.codeExample,
    xp: xpResult,
  });
}
