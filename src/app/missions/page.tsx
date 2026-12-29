"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Flame, Loader2, Target, Trophy } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";

interface Mission {
  id: string;
  slot_index: number;
  title: string;
  description: string;
  mission_type: string;
  target_ref: string;
  xp_reward: number;
  completed: number;
}

export default function MissionsPage() {
  const { user, loading: authLoading } = useAuth();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [weekly, setWeekly] = useState<{ title: string; description: string; currentXp: number; targetXp: number; completed: boolean } | null>(null);
  const [streak, setStreak] = useState({ current: 0, longest: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      fetch("/api/missions", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          setMissions(d.missions || []);
          setWeekly(d.weeklyChallenge || null);
          setStreak(d.streak || { current: 0, longest: 0 });
        })
        .finally(() => setLoading(false));
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user]);

  const routeFor = (m: Mission) => {
    if (m.mission_type === "coding") return "/coding-arena";
    if (m.mission_type === "interview") return "/interview-arena";
    if (m.mission_type === "lab") return "/labs";
    if (m.mission_type === "revision") return "/revision";
    return "/learning-path";
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">Adaptive Quests</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Target className="h-6 w-6 text-cyan-400" /> Daily Missions
            </h1>
            <p className="text-xs text-slate-400">
              Automatically adapts to your weakest mastery topics. Complete activities for real to unlock mission XP.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-amber-500/35 bg-amber-950/25 px-4 py-2.5">
            <Flame className="h-6 w-6 text-amber-400" />
            <div>
              <div className="text-lg font-black text-amber-200 leading-tight">{streak.current} Days</div>
              <div className="text-[10px] text-amber-300/80">Best: {streak.longest}d</div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Generating adaptive missions...
          </div>
        ) : !user ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
            Sign in from <Link href="/dashboard" className="text-cyan-300 underline">Dashboard</Link> to unlock daily missions & streaks.
          </div>
        ) : (
          <>
            {weekly && (
              <div className="glass-panel rounded-2xl p-6 border-purple-500/35">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-purple-300">
                      <Trophy className="h-4 w-4" /> Weekly Challenge
                    </div>
                    <h2 className="text-lg font-extrabold text-white">{weekly.title}</h2>
                    <p className="text-xs text-slate-400">{weekly.description}</p>
                  </div>
                  <div className="text-right font-mono-code">
                    <div className="text-xl font-black text-purple-300">
                      {weekly.currentXp} / {weekly.targetXp} XP
                    </div>
                    <div className="text-[11px] text-slate-400">{weekly.completed ? "COMPLETED ✓" : "In Progress"}</div>
                  </div>
                </div>
                <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all"
                    style={{ width: `${Math.min(100, Math.round((weekly.currentXp / weekly.targetXp) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              {missions.map((m) => {
                const done = Number(m.completed) === 1;
                return (
                  <Link
                    key={m.id}
                    href={routeFor(m)}
                    className={`glass-panel rounded-2xl p-5 flex items-center justify-between gap-4 transition ${
                      done ? "border-emerald-500/40 bg-emerald-950/15" : "glass-panel-hover"
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          done ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300" : "border-slate-700 bg-slate-900 text-slate-400"
                        }`}
                      >
                        {done ? <CheckCircle2 className="h-5 w-5" /> : <span className="text-xs font-mono-code font-bold">{m.slot_index}</span>}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                          Mission {m.slot_index} · {m.mission_type}
                        </div>
                        <h3 className={`text-sm font-bold ${done ? "text-emerald-200 line-through" : "text-white"}`}>{m.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">{m.description}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-mono-code font-bold text-cyan-300">
                        +{m.xp_reward} XP
                      </span>
                      {!done && <ArrowRight className="h-4 w-4 text-slate-500" />}
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
