"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Brain, CheckCircle2, Eye, Loader2, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";

interface RevItem {
  id: string;
  item_type: string;
  title: string;
  prompt: string;
  answer: string;
  interval_days: number;
  repetitions: number;
  ease_factor: number;
  due_at: string;
}

export default function RevisionPage() {
  const { user, loading: authLoading, notifyXp } = useAuth();
  const [items, setItems] = useState<RevItem[]>([]);
  const [weakTopics, setWeakTopics] = useState<{ topic_key: string; overall_mastery: number }[]>([]);
  const [missed, setMissed] = useState<{ id: string; category: string; score: number; feedback: string }[]>([]);
  const [dueCount, setDueCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [flipped, setFlipped] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/revision", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setDueCount(d.dueCount || 0);
        setWeakTopics(d.weakTopics || []);
        setMissed(d.missedInterviews || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading) setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const activeCard = items[0];

  const rateCard = async (quality: number) => {
    if (!activeCard) return;
    const res = await fetch("/api/revision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: activeCard.id, quality }),
    });
    if (res.ok) {
      const d = await res.json();
      setFlipped(false);
      if (d.xp) await notifyXp(d.xp);
      load();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">SM-2 Spaced Repetition</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Brain className="h-6 w-6 text-cyan-400" /> Revision Center
            </h1>
            <p className="text-xs text-slate-400">
              Automatically resurfaces difficult lessons, missed interview answers, and weak coding concepts at optimal intervals.
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-2 text-xs font-mono-code font-bold text-amber-200">
            {dueCount} Cards Due Today
          </div>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading spaced-repetition queue...
          </div>
        ) : !user ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
            Sign in from <Link href="/dashboard" className="text-cyan-300 underline">Dashboard</Link> to activate your SM-2 flashcard scheduler.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              {activeCard ? (
                <div className="glass-panel rounded-3xl p-6 sm:p-8 border-cyan-500/30 space-y-6">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-0.5 font-bold text-cyan-300 uppercase">
                      {activeCard.item_type} · {activeCard.title}
                    </span>
                    <span className="font-mono-code">
                      Interval: {activeCard.interval_days}d · EF: {activeCard.ease_factor}
                    </span>
                  </div>

                  <div className="min-h-[150px] flex flex-col justify-center">
                    <div className="text-lg font-bold text-white leading-relaxed">{activeCard.prompt}</div>
                    {flipped && (
                      <div className="mt-5 rounded-2xl border border-emerald-500/35 bg-emerald-950/25 p-4 text-sm text-emerald-100 leading-relaxed">
                        {activeCard.answer}
                      </div>
                    )}
                  </div>

                  {!flipped ? (
                    <button
                      onClick={() => setFlipped(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 text-sm font-bold text-white hover:brightness-110"
                    >
                      <Eye className="h-4 w-4" /> Reveal Answer
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-[11px] text-slate-400">Rate recall quality (SM-2 adjusts next interval):</div>
                      <div className="grid grid-cols-4 gap-2">
                        <button onClick={() => rateCard(1)} className="rounded-xl border border-rose-500/40 bg-rose-950/35 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-900/50">
                          <RotateCcw className="mx-auto h-3.5 w-3.5 mb-0.5" /> Again (1d)
                        </button>
                        <button onClick={() => rateCard(3)} className="rounded-xl border border-amber-500/40 bg-amber-950/35 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-900/50">
                          Hard
                        </button>
                        <button onClick={() => rateCard(4)} className="rounded-xl border border-cyan-500/40 bg-cyan-950/35 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-900/50">
                          Good (+20 XP)
                        </button>
                        <button onClick={() => rateCard(5)} className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-900/50">
                          Easy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="glass-panel rounded-2xl p-8 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400 mb-3" />
                  <p className="text-sm font-bold text-white">Revision queue cleared!</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" /> Weakest Topics
                </h2>
                {weakTopics.length === 0 ? (
                  <p className="text-xs text-slate-400">Complete lessons, arena challenges, or interviews to populate weak-topic detection.</p>
                ) : (
                  weakTopics.map((w) => (
                    <div key={w.topic_key} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-200 truncate">{w.topic_key}</span>
                        <span className="font-mono-code text-amber-300">{w.overall_mastery}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${w.overall_mastery}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-2.5">
                <h2 className="text-sm font-bold text-white">Missed Interview Questions</h2>
                {missed.length === 0 ? (
                  <p className="text-xs text-slate-400">No low-scoring interview answers yet.</p>
                ) : (
                  missed.map((m) => (
                    <div key={m.id} className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-3 text-xs">
                      <div className="flex justify-between font-bold">
                        <span className="text-rose-200">{m.category}</span>
                        <span className="font-mono-code text-rose-300">{m.score}%</span>
                      </div>
                      <p className="mt-1 text-slate-400 line-clamp-2">{m.feedback}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
