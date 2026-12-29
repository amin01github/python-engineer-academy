"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  Brain,
  Database,
  Flame,
  FolderGit2,
  LayoutDashboard,
  Map,
  Menu,
  Mic,
  Settings,
  Shield,
  Swords,
  Target,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { MentorDrawer } from "./MentorDrawer";
import { StudyTimeTracker } from "./StudyTimeTracker";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/learning-path", label: "Learning Path", icon: Map },
  { href: "/playground", label: "Python Playground", icon: Terminal },
  { href: "/missions", label: "Daily Missions", icon: Target },
  { href: "/coding-arena", label: "Coding Arena", icon: Swords },
  { href: "/interview-arena", label: "Interview Arena", icon: Mic },
  { href: "/labs", label: "Data Eng Labs", icon: Database },
  { href: "/projects", label: "Projects", icon: FolderGit2 },
  { href: "/revision", label: "Revision Center", icon: Brain },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Profile & Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, openMentor } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#070c1b]/95 border-r border-slate-800/80">
      <Link href="/" className="flex items-center gap-3 px-4 py-5 border-b border-slate-800/70">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 shadow-lg shadow-cyan-500/20">
          <Terminal className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-extrabold tracking-tight text-white truncate">
            PYTHON ACADEMY
          </div>
          <div className="text-[10px] font-medium uppercase tracking-widest text-cyan-400">
            Data Engineer RPG
          </div>
        </div>
      </Link>

      {user && (
        <div className="mx-3 mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-100 truncate">{user.displayName}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
              <Flame className="h-3 w-3" /> {user.currentStreak}d
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span>LVL {user.level} · {user.levelTitle}</span>
            <span className="font-mono-code text-cyan-300">{user.xp} XP</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="xp-shimmer h-full rounded-full transition-all duration-500"
              style={{ width: `${user.progressPct}%` }}
            />
          </div>
          <StudyTimeTracker />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-gradient-to-r from-cyan-500/20 to-blue-500/10 text-cyan-200 border border-cyan-500/35 shadow-sm shadow-cyan-500/10"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-cyan-300" : "text-slate-500")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
        {user?.role === "admin" && (
          <Link
            href="/admin"
            onClick={() => setMobileOpen(false)}
            className={cn(
              "mt-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all border",
              pathname === "/admin"
                ? "bg-purple-500/20 text-purple-200 border-purple-400/50"
                : "text-purple-300 border-purple-500/25 bg-purple-950/20 hover:bg-purple-900/30"
            )}
          >
            <Shield className="h-4 w-4 shrink-0 text-purple-300" />
            <span className="truncate">Admin Console</span>
          </Link>
        )}
      </nav>

      <div className="p-3 border-t border-slate-800/80">
        <button
          onClick={() => openMentor({ context: `Current screen: ${pathname}` })}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-purple-500/40 bg-gradient-to-r from-purple-600/25 to-cyan-600/20 px-3 py-2.5 text-xs font-bold text-purple-200 hover:brightness-125 transition"
        >
          <Bot className="h-4 w-4 text-cyan-300" />
          Open AI Mentor
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="fixed left-0 top-0 h-full w-64 z-10">{sidebarContent}</aside>
          <button
            onClick={() => setMobileOpen(false)}
            className="fixed right-4 top-4 z-20 rounded-full bg-slate-900 p-2 text-slate-200 border border-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#050814]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-200"
            aria-label="Toggle Menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-white">Python Engineer Academy</span>
          <button
            onClick={() => openMentor({ context: pathname })}
            className="rounded-lg border border-purple-500/40 bg-purple-950/60 p-2 text-purple-200"
            aria-label="Open Mentor"
          >
            <Bot className="h-4 w-4" />
          </button>
        </header>

        <main className="flex-1 w-full px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] mx-auto">
          {!user && pathname !== "/" && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/35 bg-cyan-950/30 px-4 py-3 text-sm text-cyan-100">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-cyan-300" />
                <span>Sign in to persist your XP, Boss Tests, submissions, streaks, and spaced repetition.</span>
              </div>
              <Link
                href="/settings"
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                Sign In / Create Account
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>

      <MentorDrawer />
    </div>
  );
}
