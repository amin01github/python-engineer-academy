"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Database, FileText, Loader2, Lock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PythonWorkbench } from "@/components/PythonWorkbench";
import { useAuth } from "@/components/AuthProvider";
import type { DataLab } from "@/lib/types";
import type { PyRunResult } from "@/hooks/usePyodide";

interface LabWithProgress extends DataLab {
  unlocked: boolean;
  lockReason: string;
  requiredSlug: string | null;
  progress: { code: string; score: number; passed: boolean; attempts: number } | null;
}

export default function LabsPage() {
  const { user, notifyXp } = useAuth();
  const [labs, setLabs] = useState<LabWithProgress[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/labs", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setLabs(d.labs || []);
        if (!selectedSlug && d.labs?.length) setSelectedSlug(d.labs[0].slug);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const active = labs.find((l) => l.slug === selectedSlug) || labs[0];

  const handleLabSubmit = async (res: PyRunResult, code: string) => {
    if (!user || !active || !active.unlocked) return;
    const totalCount = res.tests?.length || 1;
    const passedCount = res.tests ? res.tests.filter((t) => t.passed).length : 0;
    const apiRes = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "lab",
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
      load();
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">Sequential Work Environments</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Database className="h-6 w-6 text-emerald-400" /> Data Engineering Labs
          </h1>
          <p className="text-xs text-slate-400">
            Complete each lab&apos;s validation suite in order (Lab 1 → Lab 8) to unlock the next environment.
          </p>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading labs...
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-2">
              {labs.map((lab) => (
                <button
                  key={lab.slug}
                  disabled={!lab.unlocked}
                  onClick={() => lab.unlocked && setSelectedSlug(lab.slug)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    !lab.unlocked
                      ? "border-slate-800/70 bg-slate-950/40 opacity-55 cursor-not-allowed"
                      : active?.slug === lab.slug
                        ? "border-emerald-400/60 bg-slate-900"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className={lab.unlocked ? "text-cyan-400" : "text-slate-500"}>{lab.category}</span>
                    <span className="text-emerald-300 font-mono-code">+{lab.xpReward} XP</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white">
                    {lab.progress?.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : !lab.unlocked ? (
                      <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    ) : null}
                    <span className="truncate">{lab.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {lab.unlocked ? lab.difficulty : lab.lockReason}
                  </div>
                </button>
              ))}
            </div>

            {active && (
              <div className="lg:col-span-8 space-y-4">
                {!active.unlocked ? (
                  <div className="glass-panel rounded-2xl border-amber-500/40 p-8 text-center space-y-3">
                    <Lock className="mx-auto h-10 w-10 text-amber-300" />
                    <h2 className="text-lg font-bold text-white">{active.title} is Locked</h2>
                    <p className="text-sm text-slate-300">{active.lockReason}</p>
                  </div>
                ) : (
                  <>
                    <div className="glass-panel rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-extrabold text-white">{active.title}</h2>
                        {active.progress?.passed && (
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-0.5 text-xs font-bold text-emerald-300">
                            PASSED ({active.progress.score}%)
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-200">{active.brief}</p>
                      <div>
                        <div className="text-xs font-bold uppercase text-cyan-400 mb-1.5">Requirements</div>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {active.requirements.map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>

                      {Object.keys(active.starterFiles).length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold uppercase text-purple-300">Mounted Virtual Workspace Files</div>
                          {Object.entries(active.starterFiles).map(([fname, content]) => (
                            <div key={fname} className="rounded-xl border border-slate-800 bg-[#050814] overflow-hidden">
                              <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-900/70 px-3 py-1.5 text-[11px] font-mono-code text-cyan-300">
                                <FileText className="h-3.5 w-3.5" /> {fname}
                              </div>
                              <pre className="p-3 font-mono-code text-[11px] text-slate-300 overflow-x-auto max-h-40">{content}</pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <PythonWorkbench
                      key={active.slug}
                      initialCode={active.progress?.code || active.starterCode}
                      files={active.starterFiles}
                      testHarness={active.validatorHarness}
                      hints={active.hints}
                      solutionCode={active.solutionCode}
                      height="330px"
                      onRunComplete={handleLabSubmit}
                      contextLabel={`Data Lab: ${active.title}`}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
