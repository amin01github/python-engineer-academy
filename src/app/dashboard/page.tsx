"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Brain,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  FolderGit2,
  Loader2,
  Mic,
  Swords,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { formatStudyTime } from "@/lib/utils";

interface DashboardData {
  counts: {
    lessonsMastered: number;
    totalModules: number;
    challengesSolved: number;
    totalChallenges: number;
    labsPassed: number;
    totalLabs: number;
    projectsPassed: number;
    totalProjects: number;
    revisionDue: number;
    todayStudySeconds: number;
    totalStudySeconds: number;
  };
  resumeModule: { worldSlug: string; worldTitle: string; moduleSlug: string; title: string };
  missions: {
    id: string;
    title: string;
    description: string;
    mission_type: string;
    target_ref: string;
    xp_reward: number;
    completed: number;
  }[];
  recentXp: { id: string; amount: number; reason: string; created_at: string }[];
  weakestTopics: { topic_key: string; overall_mastery: number }[];
  achievements: { slug: string; title: string; description: string; rarity: string; unlocked: boolean }[];
}

export default function DashboardPage() {
  const { user, loading: authLoading, setUser } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingGuest, setCreatingGuest] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) setData(await res.json());
      else setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) load();
    else if (!authLoading && !user) setLoading(false);
  }, [authLoading, user]);

  const startGuest = async () => {
    setCreatingGuest(true);
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (res.ok) {
        const d = await res.json();
        setUser(d.user);
      }
    } finally {
      setCreatingGuest(false);
    }
  };

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="flex h-64 items-center justify-center text-cyan-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Command Center...
        </div>
      </AppShell>
    );
  }

  if (!user || !data) {
    return (
      <AppShell>
        <div className="glass-panel rounded-3xl p-10 text-center max-w-xl mx-auto mt-10">
          <Zap className="mx-auto h-12 w-12 text-cyan-400 mb-4" />
          <h1 className="text-2xl font-extrabold text-white">Enter Your Command Center</h1>
          <p className="mt-2 text-sm text-slate-400">
            Create a persistent local profile (or sign in) to track real XP, skill mastery, streaks, daily missions, and Boss Test unlocks.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={startGuest}
              disabled={creatingGuest}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:brightness-110"
            >
              {creatingGuest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Start as Guest Recruit
            </button>
            <Link
              href="/settings"
              className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              Register / Sign In
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const completedMissions = data.missions.filter((m) => Number(m.completed) === 1).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Hero Banner */}
        <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8 border-cyan-500/25">
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                <Trophy className="h-3.5 w-3.5" /> Level {user.level} · {user.levelTitle}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">
                Welcome back, {user.displayName}
              </h1>
              <p className="text-sm text-slate-300">
                Daily Target: <strong className="text-cyan-300">{user.dailyGoalHours} hrs</strong> · Interview Bar:{" "}
                <strong className="text-purple-300">4+ yr Data Engineer ({user.targetCompanies})</strong>
              </p>
              <div className="pt-2 max-w-md">
                <div className="flex justify-between text-[11px] font-mono-code text-slate-400 mb-1">
                  <span>{user.currentLevelXp} / {user.nextLevelXp} XP to Level {user.level + 1}</span>
                  <span className="text-cyan-300">{user.progressPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div className="xp-shimmer h-full rounded-full transition-all duration-700" style={{ width: `${user.progressPct}%` }} />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 min-w-[230px]">
              <Link
                href={`/learning-path/${data.resumeModule.moduleSlug}`}
                className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-4 text-white shadow-lg shadow-cyan-500/20 hover:brightness-110 transition"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-100">
                    Resume {data.resumeModule.worldTitle}
                  </div>
                  <div className="text-sm font-extrabold truncate">{data.resumeModule.title}</div>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0" />
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-center">
                  <div className="flex items-center justify-center gap-1 text-lg font-black text-amber-300">
                    <Flame className="h-4 w-4" /> {user.currentStreak}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Day Streak</div>
                </div>
                <div className="rounded-xl border border-purple-500/30 bg-purple-950/25 px-3 py-2 text-center">
                  <div className="text-lg font-black text-purple-300 font-mono-code">{user.xp}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Total XP</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Core KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Time Today", value: formatStudyTime(data.counts.todayStudySeconds), icon: Clock, href: "/analytics", color: "text-emerald-400" },
            { label: "Lessons Mastered", value: `${data.counts.lessonsMastered}/${data.counts.totalModules}`, icon: Award, href: "/learning-path", color: "text-cyan-400" },
            { label: "Coding Arena Solved", value: `${data.counts.challengesSolved}/${data.counts.totalChallenges}`, icon: Swords, href: "/coding-arena", color: "text-purple-400" },
            { label: "Data Labs Passed", value: `${data.counts.labsPassed}/${data.counts.totalLabs}`, icon: Database, href: "/labs", color: "text-emerald-400" },
            { label: "Projects Shipped", value: `${data.counts.projectsPassed}/${data.counts.totalProjects}`, icon: FolderGit2, href: "/projects", color: "text-amber-400" },
          ].map((k) => (
            <Link key={k.label} href={k.href} className="glass-panel glass-panel-hover rounded-2xl p-5 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">{k.label}</div>
                <div className="mt-1 text-2xl font-black font-mono-code text-white">{k.value}</div>
              </div>
              <k.icon className={`h-7 w-7 ${k.color}`} />
            </Link>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Today's Missions */}
          <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Target className="h-4 w-4 text-cyan-400" /> Today&apos;s Adaptive Missions
                </h2>
                <p className="text-xs text-slate-400">{completedMissions} of {data.missions.length} completed</p>
              </div>
              <Link href="/missions" className="text-xs font-semibold text-cyan-300 hover:underline">
                View All →
              </Link>
            </div>
            <div className="space-y-2.5">
              {data.missions.slice(0, 5).map((m) => {
                const done = Number(m.completed) === 1;
                const href =
                  m.mission_type === "coding"
                    ? "/coding-arena"
                    : m.mission_type === "interview"
                      ? "/interview-arena"
                      : m.mission_type === "lab"
                        ? "/labs"
                        : m.mission_type === "revision"
                          ? "/revision"
                          : "/learning-path";
                return (
                  <Link
                    key={m.id}
                    href={href}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition ${
                      done
                        ? "border-emerald-500/35 bg-emerald-950/20"
                        : "border-slate-800 bg-slate-900/60 hover:border-cyan-500/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CheckCircle2 className={`h-5 w-5 shrink-0 ${done ? "text-emerald-400" : "text-slate-600"}`} />
                      <div className="min-w-0">
                        <div className={`text-sm font-semibold truncate ${done ? "text-emerald-200 line-through" : "text-slate-100"}`}>
                          {m.title}
                        </div>
                        <div className="text-xs text-slate-400 truncate">{m.description}</div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-mono-code font-bold text-cyan-300">
                      +{m.xp_reward} XP
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Quick Actions */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-white">Quick Launch</h2>
              <div className="grid grid-cols-2 gap-2.5">
                <Link href="/interview-arena" className="rounded-xl border border-purple-500/30 bg-purple-950/25 p-3 hover:border-purple-400 transition">
                  <Mic className="h-5 w-5 text-purple-300 mb-1.5" />
                  <div className="text-xs font-bold text-white">Mock Interview</div>
                  <div className="text-[10px] text-slate-400">3 Modes</div>
                </Link>
                <Link href="/revision" className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3 hover:border-amber-400 transition">
                  <Brain className="h-5 w-5 text-amber-300 mb-1.5" />
                  <div className="text-xs font-bold text-white">Revision Queue</div>
                  <div className="text-[10px] text-slate-400">{data.counts.revisionDue} cards due</div>
                </Link>
              </div>
            </div>

            {/* Verified XP Feed */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-400" /> Verified XP Ledger
              </h2>
              {data.recentXp.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No XP earned yet. XP is awarded strictly for passing real coding tests, debugging tasks, interviews, and Boss Tests!
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {data.recentXp.map((x) => (
                    <div key={x.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
                      <span className="text-slate-200 truncate">{x.reason}</span>
                      <span className="font-mono-code font-bold text-emerald-400 shrink-0">+{x.amount}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Achievements Preview */}
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" /> Achievement Badges
              </h2>
              <div className="flex flex-wrap gap-2">
                {data.achievements.slice(0, 6).map((a) => (
                  <div
                    key={a.slug}
                    title={a.description}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                      a.unlocked
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                        : "border-slate-800 bg-slate-900/50 text-slate-500"
                    }`}
                  >
                    {a.unlocked ? "★ " : "○ "}
                    {a.title}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
