"use client";

import React, { useEffect, useState } from "react";
import { Plus, Save, Terminal, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PythonWorkbench } from "@/components/PythonWorkbench";
import { useAuth } from "@/components/AuthProvider";

const TEMPLATES = [
  {
    name: "ETL Dict Join",
    code: `# O(n + m) dimension lookup join in pure Python
customers = [{"id": "c1", "tier": "enterprise"}, {"id": "c2", "tier": "starter"}]
orders = [{"id": "o1", "cid": "c1", "amt": 240.0}, {"id": "o2", "cid": "c9", "amt": 55.0}]

tier_map = {c["id"]: c["tier"] for c in customers}
enriched = [{**o, "tier": tier_map.get(o["cid"], "unknown")} for o in orders]
for row in enriched:
    print(row)
`,
  },
  {
    name: "Generator Stream",
    code: `# Lazy O(1) memory pipeline
def gen_events(n):
    for i in range(1, n + 1):
        yield {"id": i, "amount": i * 10, "ok": i % 3 != 0}

valid_total = sum(e["amount"] for e in gen_events(1000) if e["ok"])
print("Total valid stream amount:", valid_total)
`,
  },
  {
    name: "SQLite In-Memory",
    code: `import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE sales (id TEXT PRIMARY KEY, region TEXT, amount REAL)")
conn.executemany(
    "INSERT OR REPLACE INTO sales VALUES (?, ?, ?)",
    [("s1", "US", 120.5), ("s2", "EU", 89.0), ("s3", "US", 79.5)],
)
for region, total in conn.execute("SELECT region, ROUND(SUM(amount), 2) FROM sales GROUP BY region"):
    print(f"{region}: \${total:.2f}")
`,
  },
  {
    name: "stdin Interactive",
    code: `# Supply lines in the stdin box below!
name = input().strip() or "Data Engineer"
print(f"Welcome to the pipeline console, {name}!")
`,
  },
];

interface Snippet {
  id: string;
  title: string;
  code: string;
  updated_at: string;
}

export default function PlaygroundPage() {
  const { user } = useAuth();
  const [code, setCode] = useState(TEMPLATES[0].code);
  const [title, setTitle] = useState("Untitled Pipeline Script");
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [saveMsg, setSaveMsg] = useState("");

  const loadSnippets = async () => {
    if (!user) return;
    const res = await fetch("/api/snippets", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSnippets(data.snippets || []);
    }
  };

  useEffect(() => {
    loadSnippets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleSave = async () => {
    if (!user) {
      setSaveMsg("Sign in to save snippets to the database.");
      return;
    }
    const res = await fetch("/api/snippets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: activeId, title, code }),
    });
    if (res.ok) {
      const d = await res.json();
      setActiveId(d.id);
      setSaveMsg("Saved ✓");
      setTimeout(() => setSaveMsg(""), 2000);
      loadSnippets();
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/snippets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (activeId === id) setActiveId(undefined);
    loadSnippets();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">Interactive Sandbox</div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <Terminal className="h-6 w-6 text-cyan-400" /> Python Playground
            </h1>
            <p className="text-xs text-slate-400">
              Full Python 3 execution inside an isolated browser WebAssembly Worker (`sqlite3`, `csv`, `json`, `re`, `heapq`, `collections`, and more).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
              placeholder="Snippet name..."
            />
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <Save className="h-3.5 w-3.5" /> Save
            </button>
            {saveMsg && <span className="text-xs text-emerald-300">{saveMsg}</span>}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-3 space-y-4">
            <div className="glass-panel rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-purple-300">Starter Templates</div>
              {TEMPLATES.map((t) => (
                <button
                  key={t.name}
                  onClick={() => {
                    setCode(t.code);
                    setTitle(t.name);
                    setActiveId(undefined);
                  }}
                  className="w-full text-left rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition"
                >
                  {t.name}
                </button>
              ))}
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">Saved Snippets</span>
                <button
                  onClick={() => {
                    setActiveId(undefined);
                    setTitle("New Script");
                    setCode("# Write your Python code here\n");
                  }}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  title="New snippet"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {!user ? (
                <p className="text-[11px] text-slate-500">Sign in to save scripts across sessions.</p>
              ) : snippets.length === 0 ? (
                <p className="text-[11px] text-slate-500">No saved scripts yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {snippets.map((s) => (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                        activeId === s.id
                          ? "border-cyan-400/50 bg-cyan-950/30 text-cyan-100"
                          : "border-slate-800 bg-slate-900/60 text-slate-300"
                      }`}
                    >
                      <button
                        onClick={() => {
                          setActiveId(s.id);
                          setTitle(s.title);
                          setCode(s.code);
                        }}
                        className="truncate text-left flex-1"
                      >
                        {s.title}
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        className="ml-2 text-slate-500 hover:text-rose-400"
                        aria-label="Delete snippet"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-9">
            <PythonWorkbench
              initialCode={TEMPLATES[0].code}
              code={code}
              onCodeChange={setCode}
              height="440px"
              showStdin
              contextLabel="Python Playground"
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
