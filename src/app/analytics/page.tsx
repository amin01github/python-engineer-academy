"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Lightbulb, Loader2 } from "lucide-react";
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

interface AnalyticsData {
  kpis: {
    overallProgressPct: number;
    lessonsCompleted: number;
    totalModules: number;
    avgLessonMastery: number;
    codingAccuracy: number;
    totalSubmissions: number;
    avgExecutionMs: number;
    interviewAccuracy: number;
    interviewAttempts: number;
    labsPassed: number;
    totalLabs: number;
    projectsPassed: number;
    totalProjects: number;
    todayStudySeconds: number;
    totalStudySeconds: number;
    dailyGoalHours: number;
  };
  weeklyXp: { label: string; xp: number }[];
  weeklyStudyTime: { label: string; minutes: number; seconds: number }[];
  worldMastery: { world: string; mastery: number; completed: number; total: number }[];
  strongestTopics: { topic_key: string; overall_mastery: number }[];
  weakestTopics: { topic_key: string; overall_mastery: number }[];
  recommendations: string[];
}

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      fetch("/api/analytics", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setData(d))
        .finally(() => setLoading(false));
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, user]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">Performance Intelligence</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-cyan-400" /> Analytics Dashboard
          </h1>
          <p className="text-xs text-slate-400">Tracks genuine skill mastery separately from passive lesson browsing.</p>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center text-cyan-300">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Crunching metrics...
          </div>
        ) : !user || !data ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-300">
            Sign in from <Link href="/dashboard" className="text-cyan-300 underline">Dashboard</Link> to view your analytics.
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Time Today", value: formatStudyTime(data.kpis.todayStudySeconds), sub: `Goal: ${data.kpis.dailyGoalHours}h · Total ${formatStudyTime(data.kpis.totalStudySeconds)}` },
                { label: "Curriculum Completion", value: `${data.kpis.overallProgressPct}%`, sub: `${data.kpis.lessonsCompleted}/${data.kpis.totalModules} Boss Tests` },
                { label: "Coding Accuracy", value: `${data.kpis.codingAccuracy}%`, sub: `${data.kpis.totalSubmissions} submissions · ${data.kpis.avgExecutionMs}ms avg` },
                { label: "Interview Accuracy", value: `${data.kpis.interviewAccuracy}%`, sub: `${data.kpis.interviewAttempts} evaluated answers` },
                { label: "Labs & Projects", value: `${data.kpis.labsPassed}/${data.kpis.totalLabs} · ${data.kpis.projectsPassed}/${data.kpis.totalProjects}`, sub: "Verified pass scores" },
              ].map((k) => (
                <div key={k.label} className="glass-panel rounded-2xl p-5">
                  <div className="text-xs text-slate-400">{k.label}</div>
                  <div className="mt-1 text-2xl font-black font-mono-code text-white">{k.value}</div>
                  <div className="mt-1 text-[11px] text-cyan-300">{k.sub}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="glass-panel rounded-2xl p-5">
                <h2 className="text-sm font-bold text-white mb-4">Daily Study Time (Minutes)</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.weeklyStudyTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 10, fontSize: 12 }}
                      />
                      <Bar dataKey="minutes" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <h2 className="text-sm font-bold text-white mb-4">Weekly XP Velocity</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.weeklyXp}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 10, fontSize: 12 }}
                      />
                      <Bar dataKey="xp" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5">
                <h2 className="text-sm font-bold text-white mb-4">World Mastery Scores (%)</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.worldMastery} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <YAxis type="category" dataKey="world" stroke="#94a3b8" fontSize={10} width={95} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 10, fontSize: 12 }}
                      />
                      <Bar dataKey="mastery" fill="#a78bfa" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="glass-panel rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-emerald-300">Strongest Topics</h3>
                {data.strongestTopics.length === 0 ? (
                  <p className="text-xs text-slate-400">Pass challenges to rank strengths.</p>
                ) : (
                  data.strongestTopics.map((t) => (
                    <div key={t.topic_key} className="flex justify-between text-xs py-1 border-b border-slate-800/70">
                      <span className="text-slate-200 truncate">{t.topic_key}</span>
                      <span className="font-mono-code text-emerald-300">{t.overall_mastery}%</span>
                    </div>
                  ))
                )}
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-amber-300">Weakest Topics</h3>
                {data.weakestTopics.length === 0 ? (
                  <p className="text-xs text-slate-400">No weak spots recorded yet.</p>
                ) : (
                  data.weakestTopics.map((t) => (
                    <div key={t.topic_key} className="flex justify-between text-xs py-1 border-b border-slate-800/70">
                      <span className="text-slate-200 truncate">{t.topic_key}</span>
                      <span className="font-mono-code text-amber-300">{t.overall_mastery}%</span>
                    </div>
                  ))
                )}
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-cyan-300 flex items-center gap-1.5">
                  <Lightbulb className="h-4 w-4" /> Actionable Recommendations
                </h3>
                <ul className="space-y-2 text-xs text-slate-300">
                  {data.recommendations.map((r, i) => (
                    <li key={i} className="rounded-lg border border-cyan-500/20 bg-cyan-950/20 px-3 py-2">
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
