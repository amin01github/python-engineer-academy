"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, CheckCircle2, ChevronRight, Clock, Loader2, Lock, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface CurriculumWorld {
  slug: string;
  orderIndex: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  accent: string;
  bossXp: number;
  unlocked: boolean;
  unlockRequirement: string;
  requiredSlug: string | null;
  masteredCount: number;
  totalModules: number;
  progressPct: number;
  modules: {
    slug: string;
    orderIndex: number;
    title: string;
    summary: string;
    estimatedMinutes: number;
    keyTopics: string[];
    unlocked: boolean;
    lockReason: string;
    requiredSlug: string | null;
    bossPassed: boolean;
    masteryScore: number;
    inProgress: boolean;
  }[];
}

const ACCENT_STYLES: Record<string, string> = {
  blue: "border-blue-500/40 bg-blue-950/20 text-blue-300",
  cyan: "border-cyan-500/40 bg-cyan-950/20 text-cyan-300",
  purple: "border-purple-500/40 bg-purple-950/20 text-purple-300",
  emerald: "border-emerald-500/40 bg-emerald-950/20 text-emerald-300",
  amber: "border-amber-500/40 bg-amber-950/20 text-amber-300",
  rose: "border-rose-500/40 bg-rose-950/20 text-rose-300",
};

export default function LearningPathPage() {
  const [worlds, setWorlds] = useState<CurriculumWorld[]>([]);
  const [activeWorldSlug, setActiveWorldSlug] = useState<string>("world-1-foundations");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/curriculum", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setWorlds(d.worlds || []))
      .finally(() => setLoading(false));
  }, []);

  const activeWorld = worlds.find((w) => w.slug === activeWorldSlug) || worlds[0];

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">Strict Stage-by-Stage Skill Tree</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white">Learning Path — 9 Worlds</h1>
          <p className="mt-1 text-sm text-slate-400">
            Strictly sequential progression: complete all 10 stages and pass each Boss Test to open the next module. Complete 100% of a World to unlock the next World.
          </p>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading skill tree...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Skill Tree Rail */}
            <div className="lg:col-span-4 space-y-2.5">
              {worlds.map((w, idx) => {
                const selected = activeWorld?.slug === w.slug;
                return (
                  <button
                    key={w.slug}
                    onClick={() => setActiveWorldSlug(w.slug)}
                    className={`w-full text-left rounded-2xl border p-4 transition relative ${
                      selected
                        ? "border-cyan-400/60 bg-slate-900 shadow-lg shadow-cyan-500/10"
                        : "border-slate-800/90 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    {idx < worlds.length - 1 && (
                      <div className="hidden lg:block absolute left-7 -bottom-3 h-3 w-0.5 bg-slate-800" />
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-black font-mono-code ${
                            w.unlocked ? ACCENT_STYLES[w.accent] || ACCENT_STYLES.cyan : "border-slate-700 bg-slate-900 text-slate-500"
                          }`}
                        >
                          {w.unlocked ? w.orderIndex : <Lock className="h-3.5 w-3.5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{w.shortTitle}</div>
                          <div className="text-[11px] text-slate-400">
                            {w.masteredCount} / {w.totalModules} mastered
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono-code font-bold text-cyan-300">{w.progressPct}%</span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 transition-all"
                        style={{ width: `${w.progressPct}%` }}
                      />
                    </div>
                    {!w.unlocked && (
                      <div className="mt-2 text-[10px] text-amber-400 flex items-center gap-1">
                        <Lock className="h-3 w-3 shrink-0" /> <span>{w.unlockRequirement}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active World Modules */}
            {activeWorld && (
              <div className="lg:col-span-8 space-y-4">
                <div className="glass-panel rounded-2xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ACCENT_STYLES[activeWorld.accent] || ACCENT_STYLES.cyan}`}>
                        {activeWorld.unlocked ? <Sparkles className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        World {activeWorld.orderIndex} {activeWorld.unlocked ? "· Unlocked" : "· Locked"}
                      </span>
                      <h2 className="mt-2 text-2xl font-extrabold text-white">{activeWorld.title}</h2>
                      <p className="mt-1 text-sm text-slate-300">{activeWorld.subtitle}</p>
                    </div>
                    <div className="rounded-xl border border-purple-500/30 bg-purple-950/30 px-4 py-2.5 text-center">
                      <Award className="mx-auto h-5 w-5 text-purple-300" />
                      <div className="text-xs font-mono-code font-bold text-purple-200 mt-0.5">
                        +{activeWorld.bossXp} XP
                      </div>
                      <div className="text-[10px] text-slate-400">World Bonus</div>
                    </div>
                  </div>
                  {!activeWorld.unlocked && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-200">
                      <span className="flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0" />
                        <strong>Stage Locked:</strong> {activeWorld.unlockRequirement}
                      </span>
                      {activeWorld.requiredSlug && (
                        <Link
                          href={`/learning-path/${activeWorld.requiredSlug}`}
                          className="rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1 font-bold text-amber-100 hover:bg-amber-500/30"
                        >
                          Go to Required Stage →
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid gap-3">
                  {activeWorld.modules.map((m) => {
                    const cardInner = (
                      <>
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-bold font-mono-code ${
                              m.bossPassed
                                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                                : m.unlocked
                                  ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-300"
                                  : "border-slate-700 bg-slate-900 text-slate-500"
                            }`}
                          >
                            {m.bossPassed ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : m.unlocked ? (
                              m.orderIndex
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className={`text-sm font-bold truncate ${m.unlocked ? "text-white" : "text-slate-400"}`}>
                                {m.title}
                              </h3>
                              {!m.unlocked && (
                                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                                  Locked
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-400 line-clamp-2">
                              {m.unlocked ? m.summary : m.lockReason}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 mr-1">
                                <Clock className="h-3 w-3" /> {m.estimatedMinutes}m
                              </span>
                              {m.keyTopics.slice(0, 3).map((t) => (
                                <span key={t} className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          {m.masteryScore > 0 && (
                            <div className="text-right hidden sm:block">
                              <div className="text-xs font-mono-code font-bold text-emerald-300">
                                {m.masteryScore}%
                              </div>
                              <div className="text-[10px] text-slate-500">Mastery</div>
                            </div>
                          )}
                          {m.unlocked ? (
                            <ChevronRight className="h-4 w-4 text-cyan-400" />
                          ) : (
                            <Lock className="h-4 w-4 text-slate-600" />
                          )}
                        </div>
                      </>
                    );

                    if (!m.unlocked) {
                      return (
                        <div
                          key={m.slug}
                          aria-disabled="true"
                          className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-4 opacity-60 cursor-not-allowed select-none"
                        >
                          {cardInner}
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={m.slug}
                        href={`/learning-path/${m.slug}`}
                        className={`glass-panel rounded-2xl p-4 flex items-center justify-between gap-4 transition ${
                          m.bossPassed ? "border-emerald-500/40" : "glass-panel-hover border-cyan-500/30"
                        }`}
                      >
                        {cardInner}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
