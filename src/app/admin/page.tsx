"use client";

import React, { useEffect, useState } from "react";
import {
  Award,
  Clock,
  Download,
  Loader2,
  Search,
  Shield,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { formatStudyTime } from "@/lib/utils";

interface LearnerSummary {
  id: string;
  email: string;
  role: string;
  displayName: string;
  xp: number;
  level: number;
  currentStreak: number;
  dailyGoalHours: number;
  lastActiveDate: string | null;
  lessonsMastered: number;
  totalModules: number;
  completionPct: number;
  avgMastery: number;
  codingSubmissions: number;
  codingAccuracy: number;
  labsPassed: number;
  totalLabs: number;
  projectsPassed: number;
  totalProjects: number;
  interviewAttempts: number;
  interviewAvgScore: number;
  todaySeconds: number;
  weekSeconds: number;
  totalSeconds: number;
}

interface AdminOverview {
  summary: {
    totalLearners: number;
    activeToday: number;
    avgTodaySeconds: number;
    totalTodaySeconds: number;
    totalLessonsMastered: number;
    totalXp: number;
    avgCodingAccuracy: number;
  };
  learners: LearnerSummary[];
}

interface LearnerDetail {
  learner: {
    id: string;
    displayName: string;
    email: string;
    level: number;
    xp: number;
    dailyGoalHours: number;
    currentStreak: number;
  };
  dailyTime14d: { date: string; label: string; seconds: number; minutes: number }[];
  worldProgress: { world: string; completed: number; total: number; mastery: number }[];
  lessonRows: {
    lesson_slug: string;
    boss_score: number;
    boss_passed: number;
    mastery_score: number;
    updated_at: string;
  }[];
  recentSubs: {
    id: string;
    target_type: string;
    target_slug: string;
    passed_count: number;
    total_count: number;
    status: string;
    created_at: string;
  }[];
  recentInterviews: {
    id: string;
    category: string;
    score: number;
    created_at: string;
  }[];
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<LearnerDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== "admin") {
      setLoading(false);
      return;
    }
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) setError(d.error || "Unable to load admin overview");
        else setData(d);
      })
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  const openLearner = async (id: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/admin/learners/${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) setDetail(await res.json());
    } finally {
      setLoadingDetail(false);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const headers = [
      "Name",
      "Email",
      "Role",
      "Level",
      "XP",
      "Modules Mastered",
      "Completion %",
      "Time Today (min)",
      "7-Day Time (min)",
      "Total Time (min)",
      "Coding Accuracy %",
      "Labs Passed",
      "Projects Passed",
      "Interview Avg %",
      "Streak (days)",
      "Last Active",
    ];
    const rows = data.learners.map((l) => [
      l.displayName,
      l.email,
      l.role,
      l.level,
      l.xp,
      `${l.lessonsMastered}/${l.totalModules}`,
      l.completionPct,
      Math.round(l.todaySeconds / 60),
      Math.round(l.weekSeconds / 60),
      Math.round(l.totalSeconds / 60),
      l.codingAccuracy,
      l.labsPassed,
      l.projectsPassed,
      l.interviewAvgScore,
      l.currentStreak,
      l.lastActiveDate || "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pea-cohort-progress-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || loading) {
    return (
      <AppShell>
        <div className="flex h-64 items-center justify-center text-cyan-300">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading Admin Console...
        </div>
      </AppShell>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <AppShell>
        <div className="glass-panel mx-auto mt-12 max-w-lg rounded-3xl border-purple-500/35 p-8 text-center space-y-3">
          <Shield className="mx-auto h-10 w-10 text-purple-300" />
          <h1 className="text-xl font-black text-white">Admin Access Required</h1>
          <p className="text-sm text-slate-300">
            This dashboard is restricted to administrator accounts (`role = &apos;admin&apos;`).
            Set <code className="text-cyan-300">ADMIN_EMAILS</code> in Vercel environment variables or update your account role in Supabase to gain access.
          </p>
        </div>
      </AppShell>
    );
  }

  const filtered = (data?.learners || []).filter(
    (l) =>
      l.displayName.toLowerCase().includes(search.toLowerCase()) ||
      l.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-purple-400">Administrator Console</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Shield className="h-6 w-6 text-purple-400" /> Learner Progress &amp; Daily Time
            </h1>
            <p className="text-xs text-slate-400">Real-time cohort visibility into stage progression, daily active study time, Boss Tests, coding accuracy, and interviews.</p>
          </div>
          <button
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-900/40"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>

        {error && <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">{error}</div>}

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Total Learners", value: data.summary.totalLearners, sub: `${data.summary.activeToday} active today`, icon: Users },
                { label: "Total Time Today", value: formatStudyTime(data.summary.totalTodaySeconds), sub: `Avg ${formatStudyTime(data.summary.avgTodaySeconds)}/learner`, icon: Clock },
                { label: "Modules Mastered", value: data.summary.totalLessonsMastered, sub: `${data.summary.totalXp.toLocaleString()} total XP`, icon: Award },
                { label: "Avg Coding Accuracy", value: `${data.summary.avgCodingAccuracy}%`, sub: "Verified Pyodide runs", icon: Shield },
              ].map((k) => (
                <div key={k.label} className="glass-panel rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400">{k.label}</div>
                    <div className="mt-1 text-2xl font-black font-mono-code text-white">{k.value}</div>
                    <div className="mt-0.5 text-[11px] text-cyan-300">{k.sub}</div>
                  </div>
                  <k.icon className="h-6 w-6 text-purple-400" />
                </div>
              ))}
            </div>

            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-white">All Learners ({filtered.length})</h2>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white focus:border-purple-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-3">Learner</th>
                      <th className="py-2.5 px-2">Level / XP</th>
                      <th className="py-2.5 px-2">Stages</th>
                      <th className="py-2.5 px-2">Today</th>
                      <th className="py-2.5 px-2">7-Day Time</th>
                      <th className="py-2.5 px-2">Total Time</th>
                      <th className="py-2.5 px-2">Code Acc.</th>
                      <th className="py-2.5 px-2">Labs / Proj.</th>
                      <th className="py-2.5 px-2">Streak</th>
                      <th className="py-2.5 pl-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filtered.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-900/60">
                        <td className="py-3 pr-3">
                          <div className="font-bold text-white">{l.displayName}</div>
                          <div className="text-[11px] text-slate-400">{l.email}</div>
                        </td>
                        <td className="py-3 px-2 font-mono-code">
                          <span className="text-purple-300 font-bold">L{l.level}</span> · {l.xp} XP
                        </td>
                        <td className="py-3 px-2 font-mono-code">
                          {l.lessonsMastered}/{l.totalModules} ({l.completionPct}%)
                        </td>
                        <td className="py-3 px-2 font-mono-code text-emerald-300 font-bold">
                          {formatStudyTime(l.todaySeconds)}
                        </td>
                        <td className="py-3 px-2 font-mono-code text-cyan-300">
                          {formatStudyTime(l.weekSeconds)}
                        </td>
                        <td className="py-3 px-2 font-mono-code text-slate-300">
                          {formatStudyTime(l.totalSeconds)}
                        </td>
                        <td className="py-3 px-2 font-mono-code">{l.codingAccuracy}%</td>
                        <td className="py-3 px-2 font-mono-code">
                          {l.labsPassed}/{l.totalLabs} · {l.projectsPassed}/{l.totalProjects}
                        </td>
                        <td className="py-3 px-2 font-mono-code text-amber-300">{l.currentStreak}d</td>
                        <td className="py-3 pl-2">
                          <button
                            onClick={() => openLearner(l.id)}
                            className="rounded-lg border border-purple-500/40 bg-purple-950/30 px-2.5 py-1 text-[11px] font-semibold text-purple-200 hover:bg-purple-900/50"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Individual Learner Drill-Down */}
            {(loadingDetail || detail) && (
              <div className="glass-panel rounded-2xl border-purple-500/40 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-purple-300">Learner Drill-Down</div>
                    <h2 className="text-xl font-black text-white">
                      {loadingDetail ? "Loading..." : `${detail?.learner.displayName} (${detail?.learner.email})`}
                    </h2>
                  </div>
                  <button
                    onClick={() => setDetail(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {detail && (
                  <>
                    <div className="grid gap-6 lg:grid-cols-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase text-emerald-300 mb-2">Daily Study Time — Last 14 Days (Minutes)</h3>
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={detail.dailyTime14d}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                              <XAxis dataKey="label" stroke="#94a3b8" fontSize={10} />
                              <YAxis stroke="#94a3b8" fontSize={10} />
                              <Tooltip
                                contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 10, fontSize: 12 }}
                              />
                              <Bar dataKey="minutes" fill="#10b981" radius={[5, 5, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase text-cyan-300 mb-2">World Completion</h3>
                        <div className="space-y-2">
                          {detail.worldProgress.map((w) => (
                            <div key={w.world} className="space-y-1 text-xs">
                              <div className="flex justify-between">
                                <span className="text-slate-200">{w.world}</span>
                                <span className="font-mono-code text-cyan-300">
                                  {w.completed}/{w.total} ({w.mastery}% avg)
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-purple-500"
                                  style={{ width: `${Math.round((w.completed / Math.max(1, w.total)) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 text-xs">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                        <div className="font-bold text-white">Recent Coding Submissions</div>
                        {detail.recentSubs.length === 0 ? (
                          <p className="text-slate-500">No submissions yet.</p>
                        ) : (
                          detail.recentSubs.slice(0, 6).map((s) => (
                            <div key={s.id} className="flex justify-between font-mono-code text-[11px] border-b border-slate-800/70 py-1">
                              <span className="truncate text-slate-300">{s.target_slug}</span>
                              <span className={s.status === "passed" ? "text-emerald-400" : "text-rose-400"}>
                                {s.status} ({s.passed_count}/{s.total_count})
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                        <div className="font-bold text-white">Recent Interview Attempts</div>
                        {detail.recentInterviews.length === 0 ? (
                          <p className="text-slate-500">No interviews yet.</p>
                        ) : (
                          detail.recentInterviews.slice(0, 6).map((iv) => (
                            <div key={iv.id} className="flex justify-between text-[11px] border-b border-slate-800/70 py-1">
                              <span className="text-slate-300 truncate">{iv.category}</span>
                              <span className="font-mono-code text-purple-300">{iv.score}%</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
