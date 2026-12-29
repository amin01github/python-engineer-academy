"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Swords } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PythonWorkbench } from "@/components/PythonWorkbench";
import { useAuth } from "@/components/AuthProvider";
import { CODING_CHALLENGES } from "@/data/coding-challenges";
import type { PyRunResult } from "@/hooks/usePyodide";

export default function CodingArenaPage() {
  const { user, notifyXp } = useAuth();
  const [filterDiff, setFilterDiff] = useState<string>("All");
  const [selectedSlug, setSelectedSlug] = useState<string>(CODING_CHALLENGES[0].slug);
  const [solvedSlugs, setSolvedSlugs] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ id: string; status: string; passed_count: number; total_count: number; execution_ms: number; created_at: string }[]>([]);

  const filtered = CODING_CHALLENGES.filter((c) => filterDiff === "All" || c.difficulty === filterDiff);
  const active = CODING_CHALLENGES.find((c) => c.slug === selectedSlug) || filtered[0] || CODING_CHALLENGES[0];

  const loadHistory = async () => {
    if (!user) return;
    const res = await fetch(`/api/submissions?targetSlug=${encodeURIComponent(active.slug)}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setHistory(d.submissions || []);
    }
    const allRes = await fetch("/api/submissions", { cache: "no-store" });
    if (allRes.ok) {
      const all = await allRes.json();
      const s = new Set<string>();
      for (const row of all.submissions || []) {
        if (row.target_type === "challenge" && row.status === "passed") s.add(row.target_slug);
      }
      setSolvedSlugs(s);
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, active.slug]);

  const handleRunComplete = async (res: PyRunResult, code: string) => {
    if (!user) return;
    const totalCount = res.tests?.length || 1;
    const passedCount = res.tests ? res.tests.filter((t) => t.passed).length : 0;
    const apiRes = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "challenge",
        targetSlug: active.slug,
        code,
        passedCount,
        totalCount,
        executionMs: res.executionMs,
        errorText: res.error,
        tests: res.tests || [],
      }),
    });
    if (apiRes.ok) {
      const d = await apiRes.json();
      if (d.xp) await notifyXp(d.xp);
      loadHistory();
    }
  };

  const diffColor = (d: string) =>
    d === "Easy"
      ? "text-emerald-300 bg-emerald-500/15 border-emerald-500/35"
      : d === "Medium"
        ? "text-amber-300 bg-amber-500/15 border-amber-500/35"
        : "text-rose-300 bg-rose-500/15 border-rose-500/35";

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-purple-400">Battle Ground</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Swords className="h-6 w-6 text-purple-400" /> Coding Arena
            </h1>
            <p className="text-xs text-slate-400">Real Pyodide test suites, expected vs actual diffs, hints, and submission history.</p>
          </div>
          <div className="flex gap-1.5">
            {["All", "Easy", "Medium", "Hard"].map((d) => (
              <button
                key={d}
                onClick={() => setFilterDiff(d)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  filterDiff === d
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                    : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Problem list */}
          <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {filtered.map((ch) => {
              const solved = solvedSlugs.has(ch.slug);
              return (
                <button
                  key={ch.slug}
                  onClick={() => setSelectedSlug(ch.slug)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    active.slug === ch.slug
                      ? "border-cyan-400/60 bg-slate-900 shadow-md"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${diffColor(ch.difficulty)}`}>
                      {ch.difficulty}
                    </span>
                    <span className="text-[11px] font-mono-code text-cyan-300">+{ch.xpReward} XP</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-sm font-bold text-white">
                    {solved && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                    <span className="truncate">{ch.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{ch.category}</div>
                </button>
              );
            })}
          </div>

          {/* Problem workspace */}
          <div className="lg:col-span-8 space-y-4">
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-white">{active.title}</h2>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${diffColor(active.difficulty)}`}>
                  {active.difficulty} · +{active.xpReward} XP
                </span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{active.prompt}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                  <div className="font-bold text-cyan-300 mb-1">Example</div>
                  {active.examples.map((ex, i) => (
                    <div key={i} className="space-y-1 font-mono-code text-[11px] text-slate-300">
                      <div>In: {ex.input}</div>
                      <div className="text-emerald-300">Out: {ex.output}</div>
                      <div className="font-sans text-slate-400">{ex.explanation}</div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                  <div className="font-bold text-purple-300 mb-1">Constraints</div>
                  <ul className="space-y-1 text-slate-300">
                    {active.constraints.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <PythonWorkbench
              key={active.slug}
              initialCode={active.starterCode}
              testHarness={active.testHarness}
              hints={active.hints}
              solutionCode={active.solutionCode}
              height="320px"
              onRunComplete={handleRunComplete}
              contextLabel={`Coding Arena: ${active.title}`}
            />

            {history.length > 0 && (
              <div className="glass-panel rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Recent Submissions</div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-1.5 text-xs font-mono-code">
                      <span className={h.status === "passed" ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                        {h.status.toUpperCase()} ({h.passed_count}/{h.total_count})
                      </span>
                      <span className="text-slate-400">{h.execution_ms} ms</span>
                      <span className="text-slate-500 text-[10px]">{new Date(h.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
