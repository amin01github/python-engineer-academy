"use client";

import React, { useEffect, useState } from "react";
import { Download, Loader2, LogOut, RotateCcw, Save, Settings, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";

export default function SettingsPage() {
  const { user, setUser, refreshUser } = useAuth();
  const [authTab, setAuthTab] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [profileForm, setProfileForm] = useState({
    displayName: "",
    targetCompanies: "Amazon, Google, Microsoft",
    dailyGoalHours: 6,
    editorFontSize: 14,
    pyodideBaseUrl: "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/",
  });
  const [mentorStatus, setMentorStatus] = useState<{ configured: boolean; provider: string } | null>(null);
  const [saveMsg, setSaveMsg] = useState("");

  useEffect(() => {
    if (user) {
      setProfileForm({
        displayName: user.displayName,
        targetCompanies: user.targetCompanies,
        dailyGoalHours: user.dailyGoalHours,
        editorFontSize: user.editorFontSize,
        pyodideBaseUrl: user.pyodideBaseUrl,
      });
    }
    fetch("/api/mentor")
      .then((r) => r.json())
      .then((d) => setMentorStatus(d))
      .catch(() => null);
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthMsg("");
    try {
      const endpoint = authTab === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authTab === "login" ? { email, password } : { email, password, displayName }
        ),
      });
      const d = await res.json();
      if (!res.ok) setAuthMsg(d.error || "Authentication failed");
      else setUser(d.user);
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (res.ok) {
        const d = await res.json();
        setUser(d.user);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profileForm.displayName,
          targetCompanies: profileForm.targetCompanies,
          dailyGoalHours: Number(profileForm.dailyGoalHours),
          editorFontSize: Number(profileForm.editorFontSize),
          pyodideBaseUrl: profileForm.pyodideBaseUrl,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setUser(d.user);
        setSaveMsg("Settings saved ✓");
        setTimeout(() => setSaveMsg(""), 2500);
      } else setSaveMsg(d.error || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "export" }),
    });
    const d = await res.json();
    if (res.ok) {
      const blob = new Blob([JSON.stringify(d.export, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "python-engineer-academy-progress.json";
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleReset = async () => {
    if (!confirm("Reset all XP, progress, submissions, and streaks? This cannot be undone.")) return;
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    await refreshUser();
    setSaveMsg("Progress reset cleanly.");
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-4xl">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">Account & Preferences</div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Settings className="h-6 w-6 text-cyan-400" /> Profile & Settings
          </h1>
        </div>

        {!user ? (
          <div className="glass-panel rounded-2xl p-6 max-w-md space-y-5">
            <div className="flex gap-2">
              <button
                onClick={() => setAuthTab("register")}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  authTab === "register" ? "bg-cyan-500 text-slate-950" : "bg-slate-900 text-slate-400 border border-slate-800"
                }`}
              >
                Create Account
              </button>
              <button
                onClick={() => setAuthTab("login")}
                className={`flex-1 rounded-lg py-2 text-xs font-bold ${
                  authTab === "login" ? "bg-cyan-500 text-slate-950" : "bg-slate-900 text-slate-400 border border-slate-800"
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-3">
              {authTab === "register" && (
                <div>
                  <label className="text-xs text-slate-400">Display Name</label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Ameen"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              )}
              <div>
                <label className="text-xs text-slate-400">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Password</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              {authMsg && <div className="text-xs text-rose-400">{authMsg}</div>}
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-sm font-bold text-white hover:brightness-110"
              >
                {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : authTab === "register" ? "Register & Enter" : "Sign In"}
              </button>
            </form>

            <button
              onClick={handleGuest}
              disabled={busy}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              Quick Start as Guest Recruit (Persistent DB Account)
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <form onSubmit={handleSaveProfile} className="glass-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">{user.displayName}</h2>
                  <p className="text-xs text-slate-400">{user.email} · Level {user.level} ({user.xp} XP)</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-400 hover:text-rose-200"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs text-slate-400">Display Name</label>
                  <input
                    value={profileForm.displayName}
                    onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Target Companies</label>
                  <input
                    value={profileForm.targetCompanies}
                    onChange={(e) => setProfileForm({ ...profileForm, targetCompanies: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Daily Learning Goal (Hours)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="16"
                    value={profileForm.dailyGoalHours}
                    onChange={(e) => setProfileForm({ ...profileForm, dailyGoalHours: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Monaco Editor Font Size (px)</label>
                  <input
                    type="number"
                    min="11"
                    max="22"
                    value={profileForm.editorFontSize}
                    onChange={(e) => setProfileForm({ ...profileForm, editorFontSize: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-slate-400">Pyodide WASM Runtime Base URL (configurable for offline/self-host)</label>
                  <input
                    value={profileForm.pyodideBaseUrl}
                    onChange={(e) => setProfileForm({ ...profileForm, pyodideBaseUrl: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono-code text-xs text-cyan-200"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2 text-xs font-bold text-white hover:brightness-110"
                >
                  <Save className="h-3.5 w-3.5" /> Save Preferences
                </button>
                {saveMsg && <span className="text-xs text-emerald-300">{saveMsg}</span>}
              </div>
            </form>

            <div className="glass-panel rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> AI Mentor Backend Status
              </div>
              <p className="text-xs text-slate-300">
                Active Engine:{" "}
                <span className="font-mono-code font-bold text-cyan-300">
                  {mentorStatus?.provider || "checking..."}
                </span>{" "}
                — API keys stay strictly on the server (`.env.local`). Core lessons, coding arena, labs, and interviews work with zero external API keys.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-white">Data Ownership</div>
                <div className="text-xs text-slate-400">Export your entire learning log as JSON or reset progress cleanly.</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/40"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Progress
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
