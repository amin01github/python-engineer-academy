"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Bug,
  CheckCircle2,
  Code2,
  FlaskConical,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  Network,
  Swords,
  Trophy,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PythonWorkbench } from "@/components/PythonWorkbench";
import { useAuth } from "@/components/AuthProvider";
import type { LessonContent } from "@/lib/types";
import type { PyRunResult } from "@/hooks/usePyodide";

const STEPS = [
  { id: "story", label: "1. Story", icon: BookOpen },
  { id: "understand", label: "2. Understand", icon: BookOpen },
  { id: "visualize", label: "3. Visualize", icon: Network },
  { id: "code", label: "4. Code", icon: Code2 },
  { id: "experiment", label: "5. Experiment", icon: FlaskConical },
  { id: "challenge", label: "6. Challenge", icon: Swords },
  { id: "debug", label: "7. Debug", icon: Bug },
  { id: "interview", label: "8. Interview", icon: Mic },
  { id: "explain", label: "9. Explain", icon: MessageSquare },
  { id: "boss", label: "10. Boss Test", icon: Trophy },
] as const;

interface LessonProgressState {
  completedSteps: string[];
  easyPassed: boolean;
  mediumPassed: boolean;
  hardPassed: boolean;
  debugPassed: boolean;
  explainText: string;
  explainScore: number;
  bossScore: number;
  bossPassed: boolean;
  masteryScore: number;
}

function isStepDone(id: string, p: LessonProgressState | null): boolean {
  if (!p) return false;
  if (id === "challenge") return p.easyPassed && p.mediumPassed && p.hardPassed;
  if (id === "debug") return p.debugPassed;
  if (id === "explain") return p.explainScore >= 55 || p.completedSteps.includes("explain");
  if (id === "boss") return p.bossPassed;
  return p.completedSteps.includes(id);
}

function isStepUnlocked(idx: number, p: LessonProgressState | null): boolean {
  if (idx <= 0) return true;
  for (let i = 0; i < idx; i++) {
    if (!isStepDone(STEPS[i].id, p)) return false;
  }
  return true;
}

export default function LessonPage({ params }: { params: Promise<{ moduleSlug: string }> }) {
  const { moduleSlug } = use(params);
  const { user, notifyXp } = useAuth();
  const [lesson, setLesson] = useState<LessonContent | null>(null);
  const [lessonMeta, setLessonMeta] = useState<{ title: string; subtitle: string } | null>(null);
  const [world, setWorld] = useState<{ slug: string; title: string; shortTitle: string } | null>(null);
  const [nextMod, setNextMod] = useState<{ slug: string; title: string } | null>(null);
  const [prevMod, setPrevMod] = useState<{ slug: string; title: string } | null>(null);
  const [progress, setProgress] = useState<LessonProgressState | null>(null);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState("");
  const [requiredSlug, setRequiredSlug] = useState<string | null>(null);
  const [requiredTitle, setRequiredTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState("");

  const [stepIdx, setStepIdx] = useState(0);
  const [challengeTier, setChallengeTier] = useState<"easy" | "medium" | "hard">("easy");
  const [explainDraft, setExplainDraft] = useState("");
  const [explainEval, setExplainEval] = useState<{ score: number; feedback: string } | null>(null);
  const [bossAnswers, setBossAnswers] = useState<Record<number, number>>({});
  const [bossResult, setBossResult] = useState<{
    score: number;
    passed: boolean;
    details: { id: string; isRight: boolean; explanation: string }[];
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setErrorBanner("");
    setBossResult(null);
    setExplainEval(null);
    setBossAnswers({});
    setChallengeTier("easy");
    fetch(`/api/curriculum/${moduleSlug}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setWorld(d.world || null);
        setNextMod(d.nextModule || null);
        setPrevMod(d.prevModule || null);
        setProgress(d.progress || null);
        setExplainDraft(d.progress?.explainText || "");
        setLocked(Boolean(d.locked));
        setLockReason(d.lockReason || "");
        setRequiredSlug(d.requiredSlug || null);
        setRequiredTitle(d.requiredTitle || null);
        setLesson(d.lesson || null);
        setLessonMeta(d.lessonMeta || null);
        if (d.progress) {
          // Land on the first incomplete unlocked stage
          const nextIdx = STEPS.findIndex((_, idx) => !isStepDone(STEPS[idx].id, d.progress));
          setStepIdx(nextIdx >= 0 ? nextIdx : STEPS.length - 1);
          if (d.progress.easyPassed && !d.progress.mediumPassed) setChallengeTier("medium");
          else if (d.progress.easyPassed && d.progress.mediumPassed && !d.progress.hardPassed) setChallengeTier("hard");
        } else {
          setStepIdx(0);
        }
      })
      .finally(() => setLoading(false));
  }, [moduleSlug]);

  const recordStep = async (payload: Record<string, unknown>) => {
    if (!user) {
      setErrorBanner("Sign in from Profile & Settings to save stage completions and unlock the next stage.");
      return null;
    }
    setSubmitting(true);
    setErrorBanner("");
    try {
      const res = await fetch("/api/progress/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleSlug, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Could not advance stage.");
        return null;
      }
      if (data.progress) setProgress(data.progress);
      if (data.xp) await notifyXp(data.xp);
      return data;
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteAndAdvance = async (stepId: string, nextIndex: number) => {
    const data = await recordStep({ action: "complete_step", stepId });
    if (data?.progress) {
      setStepIdx(nextIndex);
    }
  };

  const handleChallengeResult = async (res: PyRunResult, code: string) => {
    const passed = Boolean(res.ok && res.tests && res.tests.length > 0 && res.tests.every((t) => t.passed));
    const data = await recordStep({ action: "complete_challenge", tier: challengeTier, passed, code });
    if (passed && data?.progress) {
      if (challengeTier === "easy") setChallengeTier("medium");
      else if (challengeTier === "medium") setChallengeTier("hard");
    }
  };

  const handleDebugResult = async (res: PyRunResult, code: string) => {
    const passed = Boolean(res.ok && res.tests && res.tests.length > 0 && res.tests.every((t) => t.passed));
    await recordStep({ action: "complete_debug", passed, code });
  };

  const handleExplainSubmit = async () => {
    const data = await recordStep({ action: "submit_explain", explainText: explainDraft });
    if (data?.feedback?.evaluation) {
      setExplainEval(data.feedback.evaluation);
    }
  };

  const handleBossSubmit = async () => {
    if (!lesson) return;
    const answers = lesson.bossTest.map((_, i) => bossAnswers[i] ?? -1);
    const data = await recordStep({ action: "submit_boss", bossAnswers: answers });
    if (data?.feedback) setBossResult(data.feedback);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex h-64 items-center justify-center text-cyan-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading 10-step lesson...
        </div>
      </AppShell>
    );
  }

  // Strictly block locked modules even if user enters the URL directly!
  if (locked) {
    return (
      <AppShell>
        <div className="glass-panel mx-auto mt-12 max-w-xl rounded-3xl border-amber-500/40 p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-950/40">
            <Lock className="h-7 w-7 text-amber-300" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">Stage Locked</div>
            <h1 className="mt-1 text-2xl font-black text-white">
              {lessonMeta?.title || "Module Locked"}
            </h1>
            <p className="mt-2 text-sm text-slate-300">{lockReason}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {requiredSlug && (
              <Link
                href={`/learning-path/${requiredSlug}`}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:brightness-110"
              >
                Open Required Stage{requiredTitle ? `: ${requiredTitle}` : ""} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/learning-path"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Skill Tree
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  if (!lesson) {
    return (
      <AppShell>
        <div className="glass-panel rounded-2xl p-8 text-center">
          <p className="text-slate-300">Lesson not found.</p>
          <Link href="/learning-path" className="mt-4 inline-block text-cyan-300 underline">Back to Learning Path</Link>
        </div>
      </AppShell>
    );
  }

  const currentStep = STEPS[stepIdx];
  const currentStepDone = isStepDone(currentStep.id, progress);
  const nextStepUnlocked = stepIdx < STEPS.length - 1 && isStepUnlocked(stepIdx + 1, progress);
  const activeChallenge = lesson.challenges.find((c) => c.tier === challengeTier) || lesson.challenges[0];

  const isTierUnlocked = (tier: "easy" | "medium" | "hard") => {
    if (tier === "easy") return true;
    if (tier === "medium") return Boolean(progress?.easyPassed);
    return Boolean(progress?.easyPassed && progress?.mediumPassed);
  };

  const toneMap: Record<string, string> = {
    blue: "border-blue-500/40 bg-blue-950/35 text-blue-200",
    purple: "border-purple-500/40 bg-purple-950/35 text-purple-200",
    cyan: "border-cyan-500/40 bg-cyan-950/35 text-cyan-200",
    emerald: "border-emerald-500/40 bg-emerald-950/35 text-emerald-200",
    amber: "border-amber-500/40 bg-amber-950/35 text-amber-200",
  };

  const isPassiveStep = ["story", "understand", "visualize", "code", "experiment", "interview"].includes(
    currentStep.id
  );

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/learning-path" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300">
              <ArrowLeft className="h-3.5 w-3.5" /> {world?.title}
            </Link>
            <h1 className="mt-1 text-2xl font-black text-white">{lesson.title}</h1>
            <p className="text-xs text-slate-400">{lesson.subtitle}</p>
          </div>
          {progress && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5">
              <Award className="h-5 w-5 text-cyan-400" />
              <div>
                <div className="text-xs font-mono-code font-bold text-white">{progress.masteryScore}% Mastery</div>
                <div className="text-[10px] text-slate-400">
                  {progress.bossPassed ? "Stage Cleared ✓" : "Sequential Stage Lock Active"}
                </div>
              </div>
            </div>
          )}
        </div>

        {errorBanner && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
            {errorBanner}
          </div>
        )}

        {/* Strict 10-Step Stepper */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {STEPS.map((s, idx) => {
            const active = idx === stepIdx;
            const done = isStepDone(s.id, progress);
            const unlocked = isStepUnlocked(idx, progress);
            return (
              <button
                key={s.id}
                disabled={!unlocked}
                onClick={() => unlocked && setStepIdx(idx)}
                title={unlocked ? s.label : `Complete Step ${idx} first to unlock ${s.label}`}
                className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition flex items-center gap-1.5 ${
                  active
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : done
                      ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-300"
                      : unlocked
                        ? "border-slate-700 bg-slate-900/70 text-slate-200 hover:border-cyan-500/40"
                        : "border-slate-800/80 bg-slate-950/50 text-slate-600 cursor-not-allowed"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : !unlocked ? (
                  <Lock className="h-3 w-3" />
                ) : null}
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="glass-panel rounded-2xl p-6 space-y-5">
          {currentStep.id === "story" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-purple-500/15 border border-purple-400/30 px-3 py-1 text-[11px] font-bold text-purple-300">
                STEP 1 · REAL-WORLD STORY
              </div>
              <h2 className="text-xl font-extrabold text-white">{lesson.story.title}</h2>
              <p className="text-sm leading-relaxed text-slate-200">{lesson.story.scenario}</p>
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/25 p-4 text-sm text-cyan-100">
                <strong className="text-cyan-300">Why this matters:</strong> {lesson.story.stakes}
              </div>
            </div>
          )}

          {currentStep.id === "understand" && (
            <div className="space-y-5">
              <div className="inline-flex rounded-full bg-blue-500/15 border border-blue-400/30 px-3 py-1 text-[11px] font-bold text-blue-300">
                STEP 2 · BEGINNER → DEEP TECHNICAL
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-1">Absolute Beginner Summary</div>
                <p className="text-sm text-slate-200 leading-relaxed">{lesson.understand.beginnerSummary}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-white mb-2">Under the Hood (Experienced Depth)</h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {lesson.understand.deepTechnical.map((line, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-cyan-400 font-bold">▸</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase text-emerald-300">Data Engineering Connection</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{lesson.understand.dataEngineeringConnection}</p>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-amber-950/15 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase text-amber-300">Common Mistakes</div>
                  {lesson.understand.commonMistakes.map((cm, i) => (
                    <div key={i} className="text-xs text-slate-300">
                      <AlertTriangle className="inline h-3.5 w-3.5 text-amber-400 mr-1" />
                      <strong className="text-amber-200">{cm.mistake}</strong> → {cm.fix}
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="text-xs font-bold uppercase text-purple-300 mb-2">Revision Notes</div>
                <ul className="grid gap-1.5 sm:grid-cols-2 text-xs text-slate-300">
                  {lesson.revisionNotes.map((n, i) => (
                    <li key={i}>• {n}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {currentStep.id === "visualize" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-bold text-cyan-300">
                STEP 3 · VISUAL MENTAL MODEL
              </div>
              <h2 className="text-lg font-bold text-white">{lesson.visualize.title}</h2>
              <p className="text-xs text-slate-400">{lesson.visualize.caption}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 py-6">
                {lesson.visualize.nodes.map((node, i, arr) => (
                  <React.Fragment key={i}>
                    <div className={`min-w-[155px] rounded-2xl border p-4 text-center shadow-lg ${toneMap[node.tone || "blue"]}`}>
                      <div className="text-sm font-bold">{node.label}</div>
                      {node.sub && <div className="mt-1 text-[11px] opacity-80">{node.sub}</div>}
                    </div>
                    {i < arr.length - 1 && <ArrowRight className="h-5 w-5 text-cyan-400 shrink-0" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}

          {currentStep.id === "code" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-[11px] font-bold text-emerald-300">
                STEP 4 · RUNNABLE EXAMPLE
              </div>
              <h2 className="text-lg font-bold text-white">{lesson.codeExample.title}</h2>
              <p className="text-xs text-slate-300">{lesson.codeExample.explanation}</p>
              <PythonWorkbench
                key={`example-${moduleSlug}`}
                initialCode={lesson.codeExample.code}
                height="290px"
                contextLabel={`${lesson.title} Example`}
              />
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">Expected Output</div>
                <pre className="font-mono-code text-xs text-emerald-300 whitespace-pre-wrap">{lesson.codeExample.expectedOutput}</pre>
              </div>
            </div>
          )}

          {currentStep.id === "experiment" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-purple-500/15 border border-purple-400/30 px-3 py-1 text-[11px] font-bold text-purple-300">
                STEP 5 · MODIFY & EXPERIMENT
              </div>
              <p className="text-sm text-slate-200">{lesson.experiment.prompt}</p>
              <div className="flex flex-wrap gap-2">
                {lesson.experiment.checkpoints.map((cp, i) => (
                  <span key={i} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300">
                    ✓ {cp}
                  </span>
                ))}
              </div>
              <PythonWorkbench
                key={`exp-${moduleSlug}`}
                initialCode={lesson.experiment.starterCode}
                height="280px"
                contextLabel={`${lesson.title} Experiment`}
              />
            </div>
          )}

          {currentStep.id === "challenge" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-bold text-cyan-300">
                  STEP 6 · PASS ALL 3 (EASY → MEDIUM → HARD)
                </div>
                <div className="flex gap-1.5">
                  {(["easy", "medium", "hard"] as const).map((tier) => {
                    const passed =
                      (tier === "easy" && progress?.easyPassed) ||
                      (tier === "medium" && progress?.mediumPassed) ||
                      (tier === "hard" && progress?.hardPassed);
                    const unlocked = isTierUnlocked(tier);
                    return (
                      <button
                        key={tier}
                        disabled={!unlocked}
                        onClick={() => unlocked && setChallengeTier(tier)}
                        className={`rounded-lg border px-3 py-1 text-xs font-bold capitalize inline-flex items-center gap-1 ${
                          challengeTier === tier
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                            : passed
                              ? "border-emerald-500/40 bg-emerald-950/25 text-emerald-300"
                              : unlocked
                                ? "border-slate-700 bg-slate-900 text-slate-300"
                                : "border-slate-800 bg-slate-950 text-slate-600 cursor-not-allowed"
                        }`}
                      >
                        {passed ? <CheckCircle2 className="h-3 w-3" /> : !unlocked ? <Lock className="h-3 w-3" /> : null}
                        {tier}
                      </button>
                    );
                  })}
                </div>
              </div>
              <h3 className="text-base font-bold text-white">{activeChallenge.title}</h3>
              <p className="text-sm text-slate-300">{activeChallenge.prompt}</p>
              <PythonWorkbench
                key={`ch-${moduleSlug}-${challengeTier}`}
                initialCode={activeChallenge.starterCode}
                testHarness={activeChallenge.testHarness}
                hints={activeChallenge.hints}
                solutionCode={activeChallenge.solutionCode}
                height="280px"
                onRunComplete={handleChallengeResult}
                contextLabel={`${lesson.title} ${challengeTier} challenge`}
              />
            </div>
          )}

          {currentStep.id === "debug" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="inline-flex rounded-full bg-rose-500/15 border border-rose-400/30 px-3 py-1 text-[11px] font-bold text-rose-300">
                  STEP 7 · DEBUG BROKEN CODE (REQUIRED TO ADVANCE)
                </div>
                {progress?.debugPassed && (
                  <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" /> Fixed!
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-white">{lesson.debugExercise.title}</h3>
              <p className="text-sm text-slate-300">{lesson.debugExercise.prompt}</p>
              <PythonWorkbench
                key={`dbg-${moduleSlug}`}
                initialCode={lesson.debugExercise.starterCode}
                testHarness={lesson.debugExercise.testHarness}
                hints={lesson.debugExercise.hints}
                solutionCode={lesson.debugExercise.solutionCode}
                height="260px"
                onRunComplete={handleDebugResult}
                contextLabel={`${lesson.title} Debug`}
              />
            </div>
          )}

          {currentStep.id === "interview" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-purple-500/15 border border-purple-400/30 px-3 py-1 text-[11px] font-bold text-purple-300">
                STEP 8 · INTERVIEW QUESTIONS
              </div>
              {lesson.interviewQuestions.map((iq, i) => (
                <div key={i} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-purple-300">{iq.difficulty}</span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{iq.question}</h3>
                  <div className="text-xs text-slate-300 space-y-1">
                    <div className="font-semibold text-cyan-300">Expected Signals:</div>
                    {iq.expectedPoints.map((pt, j) => (
                      <div key={j}>• {pt}</div>
                    ))}
                  </div>
                  <details className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
                    <summary className="cursor-pointer font-semibold text-emerald-300">Reveal Model Answer</summary>
                    <p className="mt-2 leading-relaxed">{iq.modelAnswer}</p>
                  </details>
                </div>
              ))}
            </div>
          )}

          {currentStep.id === "explain" && (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-[11px] font-bold text-amber-300">
                STEP 9 · EXPLAIN IN YOUR OWN WORDS (≥55% UNLOCKS BOSS TEST)
              </div>
              <p className="text-sm font-semibold text-white">{lesson.explainPrompt.question}</p>
              <div className="text-xs text-slate-400">
                Key concepts to demonstrate naturally: {lesson.explainPrompt.keyConcepts.join(", ")}
              </div>
              <textarea
                value={explainDraft}
                onChange={(e) => setExplainDraft(e.target.value)}
                rows={5}
                placeholder="Write a clear explanation as if teaching a teammate or answering an interviewer..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <button
                onClick={handleExplainSubmit}
                disabled={submitting || !user || explainDraft.trim().length < 10}
                className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50"
              >
                {submitting ? "Evaluating..." : "Evaluate My Explanation (+40 XP)"}
              </button>
              {explainEval && (
                <div className={`rounded-xl border p-4 text-xs space-y-2 ${explainEval.score >= 55 ? "border-emerald-500/40 bg-emerald-950/25" : "border-amber-500/40 bg-amber-950/25"}`}>
                  <div className="font-bold text-white">Score: {explainEval.score}% {explainEval.score >= 55 ? "— Boss Test Unlocked!" : "— Needs ≥55% to unlock Boss Test"}</div>
                  <p className="text-slate-200">{explainEval.feedback}</p>
                  <details>
                    <summary className="cursor-pointer text-emerald-300 font-semibold">Compare with strong explanation</summary>
                    <p className="mt-1.5 text-slate-300">{lesson.explainPrompt.sampleStrongExplanation}</p>
                  </details>
                </div>
              )}
            </div>
          )}

          {currentStep.id === "boss" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="inline-flex rounded-full bg-rose-500/20 border border-rose-400/40 px-3 py-1 text-[11px] font-bold text-rose-200">
                  STEP 10 · BOSS TEST (70%+ TO UNLOCK NEXT MODULE)
                </div>
                {progress?.bossPassed && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                    <Trophy className="h-4 w-4" /> Cleared ({progress.bossScore}%)
                  </span>
                )}
              </div>

              {lesson.bossTest.map((q, qIdx) => (
                <div key={q.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
                  <div className="text-sm font-bold text-white">
                    Q{qIdx + 1}. {q.prompt}
                  </div>
                  <div className="grid gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = bossAnswers[qIdx] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          onClick={() => setBossAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`text-left rounded-lg border px-3.5 py-2.5 text-xs transition ${
                            picked
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                              : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {bossResult && (
                    <div
                      className={`text-xs flex items-start gap-2 rounded-lg px-3 py-2 ${
                        bossResult.details[qIdx]?.isRight
                          ? "bg-emerald-950/40 text-emerald-200"
                          : "bg-rose-950/40 text-rose-200"
                      }`}
                    >
                      {bossResult.details[qIdx]?.isRight ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      )}
                      <span>{bossResult.details[qIdx]?.explanation}</span>
                    </div>
                  )}
                </div>
              ))}

              <button
                onClick={handleBossSubmit}
                disabled={submitting || !user || Object.keys(bossAnswers).length < lesson.bossTest.length}
                className="rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 px-6 py-3 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50"
              >
                {submitting ? "Grading Boss Test..." : "Submit Boss Test (+100 XP)"}
              </button>

              {bossResult && (
                <div
                  className={`rounded-xl border p-4 text-sm font-bold ${
                    bossResult.passed
                      ? "border-emerald-500/50 bg-emerald-950/30 text-emerald-200"
                      : "border-rose-500/50 bg-rose-950/30 text-rose-200"
                  }`}
                >
                  Boss Score: {bossResult.score}% —{" "}
                  {bossResult.passed
                    ? "VICTORY! Next stage unlocked & added to your Revision Center."
                    : "Review explanations and retry to hit 70%+."}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Strict Bottom Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {stepIdx > 0 ? (
              <button
                onClick={() => setStepIdx((i) => i - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Previous Step
              </button>
            ) : prevMod ? (
              <Link
                href={`/learning-path/${prevMod.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Prev: {prevMod.title}
              </Link>
            ) : null}
          </div>

          <div className="flex gap-2">
            {stepIdx < STEPS.length - 1 ? (
              isPassiveStep && !currentStepDone ? (
                <button
                  onClick={() => handleCompleteAndAdvance(currentStep.id, stepIdx + 1)}
                  disabled={submitting || !user}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Complete Step &amp; Unlock Next <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : nextStepUnlocked ? (
                <button
                  onClick={() => setStepIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
                >
                  Next Step <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-semibold text-slate-500">
                  <Lock className="h-3.5 w-3.5" /> Complete current step to unlock Step {stepIdx + 2}
                </span>
              )
            ) : progress?.bossPassed && nextMod ? (
              <Link
                href={`/learning-path/${nextMod.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
              >
                Next Module: {nextMod.title} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : progress?.bossPassed ? (
              <Link
                href="/learning-path"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 px-5 py-2.5 text-xs font-bold text-white hover:brightness-110"
              >
                World Complete! View Next World <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs font-semibold text-slate-500">
                <Lock className="h-3.5 w-3.5" /> Pass Boss Test (≥70%) to unlock next module
              </span>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
