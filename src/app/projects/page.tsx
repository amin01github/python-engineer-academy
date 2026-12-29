"use client";

import React, { useEffect, useState } from "react";
import { Bug, CheckCircle2, FolderGit2, Loader2, Lock, Unlock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PythonWorkbench } from "@/components/PythonWorkbench";
import { useAuth } from "@/components/AuthProvider";
import type { ProjectDef } from "@/lib/types";
import type { PyRunResult } from "@/hooks/usePyodide";

interface ProjectItem extends ProjectDef {
  unlocked: boolean;
  lockReason: string;
  requiredSlug: string | null;
  solutionLocked: boolean;
  progress: {
    completedTasks: string[];
    code: string;
    passed: boolean;
    score: number;
    attempts: number;
    solutionUnlocked: boolean;
  } | null;
}

export default function ProjectsPage() {
  const { user, notifyXp } = useAuth();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tier, setTier] = useState("All");
  const [selectedSlug, setSelectedSlug] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setProjects(d.projects || []);
        if (!selectedSlug && d.projects?.length) setSelectedSlug(d.projects[0].slug);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const filtered = projects.filter((p) => tier === "All" || p.tier === tier);
  const active = projects.find((p) => p.slug === selectedSlug) || filtered[0];

  const handleSubmit = async (res: PyRunResult, code: string) => {
    if (!user || !active || !active.unlocked) return;
    const totalCount = res.tests?.length || 1;
    const passedCount = res.tests ? res.tests.filter((t) => t.passed).length : 0;
    const apiRes = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "project",
        targetSlug: active.slug,
        code,
        passedCount,
        totalCount,
        executionMs: res.executionMs,
        errorText: res.error,
        completedTasks: active.progress?.completedTasks || [],
      }),
    });
    if (apiRes.ok) {
      const d = await apiRes.json();
      if (d.xp) await notifyXp(d.xp);
      load();
    }
  };

  const toggleTask = async (task: string) => {
    if (!user || !active || !active.unlocked) return;
    const cur = new Set(active.progress?.completedTasks || []);
    if (cur.has(task)) cur.delete(task);
    else cur.add(task);
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectSlug: active.slug, action: "save_tasks", completedTasks: Array.from(cur) }),
    });
    load();
  };

  const unlockSolution = async () => {
    if (!user || !active || !active.unlocked) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectSlug: active.slug, action: "unlock_solution" }),
    });
    load();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">Sequential Portfolio Center</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <FolderGit2 className="h-6 w-6 text-amber-400" /> Real-World Projects
            </h1>
            <p className="text-xs text-slate-400">13 progressive projects unlocked strictly stage by stage as you ship each previous project.</p>
          </div>
          <div className="flex gap-1.5">
            {["All", "Beginner", "Intermediate", "Advanced"].map((t) => (
              <button
                key={t}
                onClick={() => setTier(t)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  tier === t ? "border-amber-400 bg-amber-500/20 text-amber-200" : "border-slate-700 bg-slate-900 text-slate-400"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading projects...
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-2 max-h-[700px] overflow-y-auto pr-1">
              {filtered.map((p) => (
                <button
                  key={p.slug}
                  disabled={!p.unlocked}
                  onClick={() => p.unlocked && setSelectedSlug(p.slug)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    !p.unlocked
                      ? "border-slate-800/70 bg-slate-950/40 opacity-55 cursor-not-allowed"
                      : active?.slug === p.slug
                        ? "border-amber-400/60 bg-slate-900"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className={p.unlocked ? "text-amber-300" : "text-slate-500"}>{p.tier}</span>
                    <span className="font-mono-code text-cyan-300">+{p.xpReward} XP</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-white">
                    {p.progress?.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : !p.unlocked ? (
                      <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    ) : null}
                    <span className="truncate">{p.title}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {p.unlocked ? `~${p.estimatedHours} hrs` : p.lockReason}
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
                    <div className="glass-panel rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-xl font-extrabold text-white">{active.title}</h2>
                        {active.progress?.passed && (
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-0.5 text-xs font-bold text-emerald-300">
                            SHIPPED ✓
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-200">{active.businessReq}</p>

                      <div className="grid gap-3 md:grid-cols-2 text-xs">
                        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1">
                          <div className="font-bold text-cyan-300">Architecture</div>
                          <p className="text-slate-300">{active.architecture}</p>
                          <div className="font-bold text-purple-300 pt-2">Folder Structure</div>
                          <pre className="font-mono-code text-[11px] text-slate-400">{active.folderStructure}</pre>
                        </div>
                        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                          <div className="font-bold text-emerald-300">Implementation Checklist</div>
                          {active.tasks.map((task) => {
                            const checked = active.progress?.completedTasks?.includes(task);
                            return (
                              <label key={task} className="flex items-start gap-2 cursor-pointer text-slate-300">
                                <input
                                  type="checkbox"
                                  checked={Boolean(checked)}
                                  onChange={() => toggleTask(task)}
                                  className="mt-0.5 accent-emerald-500"
                                />
                                <span className={checked ? "line-through text-emerald-300" : ""}>{task}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl border border-rose-500/25 bg-rose-950/15 p-3 text-xs space-y-1">
                        <div className="font-bold text-rose-300 flex items-center gap-1.5">
                          <Bug className="h-3.5 w-3.5" /> Debugging Scenario
                        </div>
                        <div className="text-slate-200"><strong>Symptom:</strong> {active.debugScenario.symptom}</div>
                        <div className="font-mono-code text-[11px] text-rose-200">{active.debugScenario.brokenCode}</div>
                        <div className="text-slate-400"><strong>Root Cause:</strong> {active.debugScenario.rootCause}</div>
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                        <div className="font-bold text-amber-300 mb-1">Project Interview Questions</div>
                        {active.interviewQuestions.map((q, i) => (
                          <div key={i} className="text-slate-300">• {q}</div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        {active.solutionLocked ? (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Lock className="h-3.5 w-3.5" /> Solution locked until attempt or unlock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Unlock className="h-3.5 w-3.5" /> Solution unlocked
                          </span>
                        )}
                      </span>
                      {active.solutionLocked && user && (
                        <button
                          onClick={unlockSolution}
                          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] font-semibold text-slate-300 hover:border-amber-400"
                        >
                          Request Solution Unlock
                        </button>
                      )}
                    </div>

                    <PythonWorkbench
                      key={active.slug}
                      initialCode={active.progress?.code || active.starterCode}
                      testHarness={active.testHarness}
                      solutionCode={active.solutionCode}
                      solutionLocked={active.solutionLocked}
                      height="310px"
                      onRunComplete={handleSubmit}
                      contextLabel={`Project: ${active.title}`}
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
