"use client";

import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Clock, Loader2, Mic, Play, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { INTERVIEW_CATEGORIES, INTERVIEW_QUESTIONS } from "@/data/interview-questions";
import type { InterviewQuestion } from "@/lib/types";

type Mode = "quick" | "technical" | "experienced";

interface EvalResponse {
  evaluation: {
    score: number;
    breakdown: {
      correctness: number;
      depth: number;
      practicality: number;
      clarity: number;
      edgeCases: number;
      performance: number;
    };
    matchedKeywords: string[];
    missingKeywords: string[];
    feedback: string;
  };
  modelAnswer: string;
  explanation: string;
  seniorSignals: string[];
  commonMistakes: string[];
  followUps: string[];
  codeExample: string;
}

export default function InterviewArenaPage() {
  const { user, notifyXp } = useAuth();
  const [mode, setMode] = useState<Mode>("quick");
  const [category, setCategory] = useState<string>("all");
  const [selected, setSelected] = useState<InterviewQuestion>(INTERVIEW_QUESTIONS[0]);
  const [answer, setAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState<EvalResponse | null>(null);
  const [timerSec, setTimerSec] = useState<number | null>(null);

  const filtered = INTERVIEW_QUESTIONS.filter(
    (q) => q.modes.includes(mode) && (category === "all" || q.category === category)
  );

  useEffect(() => {
    if (filtered.length > 0 && !filtered.some((q) => q.slug === selected.slug)) {
      setSelected(filtered[0]);
      setResult(null);
      setAnswer("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, category]);

  useEffect(() => {
    if (timerSec === null || timerSec <= 0) return;
    const id = setTimeout(() => setTimerSec((t) => (t !== null ? t - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [timerSec]);

  const startTimedQuick = () => {
    setMode("quick");
    setCategory("all");
    const rand = INTERVIEW_QUESTIONS[Math.floor(Math.random() * INTERVIEW_QUESTIONS.length)];
    setSelected(rand);
    setAnswer("");
    setResult(null);
    setTimerSec(180);
  };

  const evaluate = async () => {
    if (!user || answer.trim().length < 5) return;
    setEvaluating(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionSlug: selected.slug,
          mode,
          answerText: answer,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setResult(d);
        setTimerSec(null);
        if (d.xp) await notifyXp(d.xp);
      }
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-purple-400">4+ Yr Data Engineer Benchmark</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Mic className="h-6 w-6 text-purple-400" /> Interview Arena
            </h1>
            <p className="text-xs text-slate-400">
              Evaluated on correctness, depth, practicality, clarity, edge cases, and performance — buzzwords alone do not score high.
            </p>
          </div>
          <button
            onClick={startTimedQuick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
          >
            <Play className="h-3.5 w-3.5" /> Start Timed Quick Question (3m)
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { id: "quick" as Mode, title: "Mode A: Quick Interview", desc: "Focused 10-question sprint with optional countdown timer." },
            { id: "technical" as Mode, title: "Mode B: Technical Interview", desc: "Deep Python, OOP, Algorithms, SQL & PySpark fundamentals." },
            { id: "experienced" as Mode, title: "Mode C: Experienced Data Engineer", desc: "Real scenarios: OOMs, skew, retries, idempotency, CDC & SLAs." },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`text-left rounded-2xl border p-4 transition ${
                mode === m.id
                  ? "border-purple-400 bg-purple-950/30 shadow-lg shadow-purple-500/10"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
              }`}
            >
              <div className="text-sm font-bold text-white">{m.title}</div>
              <div className="mt-1 text-xs text-slate-400">{m.desc}</div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCategory("all")}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              category === "all" ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40" : "bg-slate-900 text-slate-400 border border-slate-800"
            }`}
          >
            All Categories
          </button>
          {INTERVIEW_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                category === c ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40" : "bg-slate-900 text-slate-400 border border-slate-800"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Questions rail */}
          <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filtered.map((q) => (
              <button
                key={q.slug}
                onClick={() => {
                  setSelected(q);
                  setAnswer("");
                  setResult(null);
                  setTimerSec(null);
                }}
                className={`w-full text-left rounded-xl border p-3.5 transition ${
                  selected.slug === q.slug ? "border-purple-400/60 bg-slate-900" : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                  <span className="text-cyan-400">{q.category}</span>
                  <span className="text-purple-300">{q.difficulty}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white line-clamp-2">{q.question}</div>
              </button>
            ))}
          </div>

          {/* Active Interview Panel */}
          <div className="lg:col-span-8 space-y-4">
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-purple-500/35 bg-purple-950/40 px-2.5 py-0.5 text-[11px] font-bold text-purple-200">
                    {selected.difficulty}
                  </span>
                  <span className="text-xs font-mono-code text-cyan-300">+{selected.xpReward} XP (≥65%)</span>
                </div>
                {timerSec !== null && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-mono-code font-bold ${timerSec < 30 ? "bg-rose-500/20 text-rose-300" : "bg-cyan-500/15 text-cyan-300"}`}>
                    <Clock className="h-3.5 w-3.5" /> {Math.floor(timerSec / 60)}:{String(timerSec % 60).padStart(2, "0")}
                  </span>
                )}
              </div>

              <h2 className="text-lg font-extrabold text-white leading-snug">{selected.question}</h2>

              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={7}
                placeholder="Structure your answer like a senior Data Engineer: 1) Core mechanism, 2) Trade-offs & complexity, 3) Edge cases / failure modes, 4) Real pipeline example..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
              />

              <button
                onClick={evaluate}
                disabled={evaluating || !user || answer.trim().length < 5}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50"
              >
                {evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Award className="h-4 w-4" />}
                Evaluate My Answer
              </button>
            </div>

            {result && (
              <div className="glass-panel rounded-2xl p-6 space-y-5 border-cyan-500/35">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase font-bold text-cyan-400">Rubric Evaluation</div>
                    <div className="text-3xl font-black font-mono-code text-white">{result.evaluation.score}%</div>
                  </div>
                  <div className="max-w-lg text-xs text-slate-200 leading-relaxed">{result.evaluation.feedback}</div>
                </div>

                {/* 6-dimension breakdown */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {Object.entries(result.evaluation.breakdown).map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                      <div className="flex justify-between text-[11px] capitalize text-slate-400">
                        <span>{k}</span>
                        <span className="font-mono-code font-bold text-cyan-300">{v}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${v >= 75 ? "bg-emerald-400" : v >= 55 ? "bg-amber-400" : "bg-rose-400"}`}
                          style={{ width: `${v}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase text-emerald-300">Model Answer</div>
                  <p className="text-xs text-slate-200 leading-relaxed">{result.modelAnswer}</p>
                  <p className="text-xs text-slate-400">{result.explanation}</p>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[#050814] p-3 font-mono-code text-xs text-cyan-200">
                    {result.codeExample}
                  </pre>
                </div>

                <div className="grid gap-4 md:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-4 space-y-1.5">
                    <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Experienced Candidate Signals
                    </div>
                    {result.seniorSignals.map((s, i) => (
                      <div key={i} className="text-slate-300">• {s}</div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-rose-500/25 bg-rose-950/20 p-4 space-y-1.5">
                    <div className="font-bold text-rose-300 flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5" /> Common Incorrect Answers
                    </div>
                    {result.commonMistakes.map((s, i) => (
                      <div key={i} className="text-slate-300">• {s}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
