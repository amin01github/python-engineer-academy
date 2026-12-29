"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Loader2, Send, Sparkles, X } from "lucide-react";
import { useAuth } from "./AuthProvider";

interface Msg {
  role: "user" | "assistant";
  content: string;
  provider?: string;
}

export function MentorDrawer() {
  const { mentorState, closeMentor, user } = useAuth();
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"explain" | "hint" | "review" | "interview" | "gap">("explain");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "I am your **AI Data Engineering Mentor**. Ask for a beginner-friendly explanation, a progressive hint, a code review, or an experienced-level interview follow-up.",
    },
  ]);

  useEffect(() => {
    if (mentorState.open && mentorState.prompt) {
      setInput(mentorState.prompt);
      if (mentorState.code) setMode("review");
    }
  }, [mentorState.open, mentorState.prompt, mentorState.code]);

  const send = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if (!text || loading) return;
    if (!user) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Please sign in (or click **Start as Guest Recruit**) to chat with your AI Mentor." },
      ]);
      return;
    }
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          mode,
          code: mentorState.code,
          context: mentorState.context,
        }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: data.reply || data.error || "Mentor returned an empty reply.",
          provider: data.provider,
        },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Network error reaching `/api/mentor`. Try again shortly." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {mentorState.open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeMentor}
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed right-0 top-0 z-[70] flex h-full w-full max-w-md flex-col border-l border-cyan-500/25 bg-[#080d1d] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/30 to-purple-500/30 border border-cyan-400/40">
                  <Bot className="h-5 w-5 text-cyan-300" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100">AI Engineering Mentor</h2>
                  <p className="text-[11px] text-slate-400">Server-side · Safe API · Heuristic fallback</p>
                </div>
              </div>
              <button
                onClick={closeMentor}
                aria-label="Close AI Mentor"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto border-b border-slate-800/80 px-4 py-2.5">
              {(["explain", "hint", "review", "interview", "gap"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                    mode === m
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-400/40"
                      : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {mentorState.context && (
              <div className="mx-4 mt-3 rounded-lg border border-purple-500/30 bg-purple-950/30 px-3 py-2 text-xs text-purple-200">
                <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-purple-300" />
                Context: {mentorState.context}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-3 p-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl px-3.5 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "ml-8 bg-cyan-600/20 border border-cyan-500/30 text-cyan-50"
                      : "mr-4 bg-slate-900/90 border border-slate-800 text-slate-200"
                  }`}
                >
                  {m.content}
                  {m.provider && (
                    <div className="mt-2 text-[10px] text-slate-500">via {m.provider}</div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-cyan-300 px-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Analyzing your question...
                </div>
              )}
            </div>

            <div className="border-t border-slate-800 p-3 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {["Explain generators vs lists", "Review my code for edge cases", "How does idempotency work?"].map(
                  (q) => (
                    <button
                      key={q}
                      onClick={() => send(q)}
                      className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                    >
                      {q}
                    </button>
                  )
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex gap-2"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask your mentor anything..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
