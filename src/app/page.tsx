"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Code2,
  Database,
  Flame,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  Swords,
  Terminal,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { WORLDS, TOTAL_MODULES } from "@/data/curriculum-worlds";
import { PythonWorkbench } from "@/components/PythonWorkbench";

const TEASER_CODE = `# Welcome to Python Engineer Academy
# Run REAL Python 3 in your browser via Pyodide WebAssembly!
orders = [
    {"id": "O1", "amount": 120.50, "valid": True},
    {"id": "O2", "amount": -15.00, "valid": False},
    {"id": "O3", "amount": 279.50, "valid": True},
]

clean_revenue = sum(o["amount"] for o in orders if o["valid"])
print(f"Valid orders: {sum(1 for o in orders if o['valid'])} / {len(orders)}")
print(f"Clean Revenue: \${clean_revenue:.2f}")
`;

export default function HomePage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [starting, setStarting] = useState(false);

  const handleStartGuest = async () => {
    if (user) {
      router.push("/dashboard");
      return;
    }
    setStarting(true);
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        router.push("/dashboard");
      }
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen cyber-grid">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#050814]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 shadow-lg shadow-cyan-500/25">
              <Terminal className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight text-white">PYTHON ENGINEER ACADEMY</div>
              <div className="text-[10px] uppercase tracking-widest text-cyan-400">Zero → Production Data Engineer</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/playground"
              className="hidden sm:inline-flex items-center rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              Playground
            </Link>
            <Link
              href="/settings"
              className="inline-flex items-center rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-cyan-400/50 hover:text-white"
            >
              {user ? "Profile" : "Sign In"}
            </Link>
            <button
              onClick={handleStartGuest}
              disabled={starting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-cyan-500/20 hover:brightness-110 disabled:opacity-60"
            >
              {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
              {user ? "Enter Dashboard" : "Start Training"}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-950/40 px-3.5 py-1 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> 9 Worlds · {TOTAL_MODULES} Modules · Real WASM Python
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.06] text-white">
              From Zero Python to{" "}
              <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 bg-clip-text text-transparent glow-text">
                Production Data Engineer
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Not another passive video course. Train with real-world ETL labs, intentionally broken debugging scripts,
              Boss Tests, prerequisite-gated skill trees, and 4+ year Data Engineer interview simulations targeting
              Amazon, Google, and Microsoft.
            </p>

            {/* Loop Pill */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono-code text-cyan-300">
              {["Learn", "Code", "Debug", "Explain", "Apply", "Test"].map((step, i, arr) => (
                <React.Fragment key={step}>
                  <span className="rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1">
                    {step}
                  </span>
                  {i < arr.length - 1 && <span className="text-slate-600">→</span>}
                </React.Fragment>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={handleStartGuest}
                disabled={starting}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-600 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-cyan-500/25 hover:brightness-110 transition"
              >
                {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {user ? "Resume Your Journey" : "Launch Academy (Instant Profile)"}
              </button>
              <Link
                href="/learning-path"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white transition"
              >
                Explore 9-World Skill Tree
              </Link>
            </div>

            {/* Honest Engineering Note */}
            <p className="flex items-start gap-2 text-xs text-slate-400 max-w-lg pt-1">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              No shortcuts or fake XP: completing lessons never unlocks mastery alone — pass real Pyodide coding tests,
              debug challenges, and Boss Tests to advance.
            </p>
          </motion.div>

          {/* Interactive Live Teaser */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <PythonWorkbench
              initialCode={TEASER_CODE}
              height="270px"
              contextLabel="Homepage Live Python Demo"
            />
          </motion.div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Code2, title: "Browser Python WASM", desc: "Execute real Python 3 inside an isolated Web Worker with timeout protection — zero server risk." },
            { icon: Swords, title: "Coding & Boss Arena", desc: "Progressively harder ETL, hash-map, sliding window, and DAG problems with expected vs actual diffs." },
            { icon: Mic, title: "Interview Arena", desc: "Quick 10, Technical 30, and 4+ yr Data Engineer scenario modes with multi-dimension rubric feedback." },
            { icon: Database, title: "8 Labs & 13 Projects", desc: "Work with real CSV/JSON/JSONL/SQLite files in virtual workspaces and ship portfolio-grade systems." },
          ].map((f) => (
            <div key={f.title} className="glass-panel glass-panel-hover rounded-2xl p-5">
              <f.icon className="h-6 w-6 text-cyan-400 mb-3" />
              <h3 className="text-sm font-bold text-white">{f.title}</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9-World Roadmap Preview */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 pb-24">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-purple-400">Complete Curriculum</div>
            <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
              9 Progressive Worlds · {TOTAL_MODULES} Structured Modules
            </h2>
          </div>
          <Link href="/learning-path" className="text-sm font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1">
            Open Full Skill Tree <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORLDS.map((w) => (
            <Link
              key={w.slug}
              href="/learning-path"
              className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-cyan-400">
                    World {w.orderIndex}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                    <Flame className="h-3 w-3 text-amber-400" /> {w.modules.length} modules
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-white">{w.shortTitle}</h3>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{w.subtitle}</p>
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-purple-300">
                <span className="inline-flex items-center gap-1">
                  <Award className="h-3.5 w-3.5" /> Boss +{w.bossXp} XP
                </span>
                <span className="text-slate-500">View →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
