"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Award, Sparkles, Zap } from "lucide-react";

export interface ClientUser {
  id: string;
  email: string;
  role: string;
  displayName: string;
  bio: string;
  targetCompanies: string;
  dailyGoalHours: number;
  xp: number;
  level: number;
  levelTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  skillPoints: number;
  currentStreak: number;
  longestStreak: number;
  editorFontSize: number;
  pyodideBaseUrl: string;
  todayStudySeconds?: number;
}

export interface XpEventPayload {
  awarded?: boolean;
  amount?: number;
  leveledUp?: boolean;
  newLevel?: number;
  newAchievements?: { title: string; xpBonus: number }[];
}

interface ToastItem {
  id: number;
  title: string;
  subtitle: string;
  tone: "xp" | "level" | "badge";
}

interface AuthContextValue {
  user: ClientUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  notifyXp: (xp?: XpEventPayload | null) => Promise<void>;
  setUser: (u: ClientUser | null) => void;
  openMentor: (opts?: { context?: string; code?: string; prompt?: string }) => void;
  mentorState: { open: boolean; context?: string; code?: string; prompt?: string };
  closeMentor: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mentorState, setMentorState] = useState<{
    open: boolean;
    context?: string;
    code?: string;
    prompt?: string;
  }>({ open: false });

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const notifyXp = useCallback(
    async (xp?: XpEventPayload | null) => {
      if (xp?.awarded && xp.amount) {
        pushToast({
          title: `+${xp.amount} XP Earned`,
          subtitle: "Verified progress saved to your profile",
          tone: "xp",
        });
      }
      if (xp?.leveledUp && xp.newLevel) {
        pushToast({
          title: `LEVEL UP → Level ${xp.newLevel}!`,
          subtitle: "+1 Skill Point unlocked",
          tone: "level",
        });
      }
      if (xp?.newAchievements?.length) {
        for (const a of xp.newAchievements) {
          pushToast({
            title: `Badge Unlocked: ${a.title}`,
            subtitle: `Bonus +${a.xpBonus} XP`,
            tone: "badge",
          });
        }
      }
      await refreshUser();
    },
    [pushToast, refreshUser]
  );

  const openMentor = useCallback((opts?: { context?: string; code?: string; prompt?: string }) => {
    setMentorState({ open: true, ...opts });
  }, []);

  const closeMentor = useCallback(() => {
    setMentorState((prev) => ({ ...prev, open: false }));
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, notifyXp, setUser, openMentor, mentorState, closeMentor }}
    >
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex flex-col gap-2.5 max-w-sm">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.94 }}
              className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${
                t.tone === "level"
                  ? "border-purple-400/60 bg-purple-950/90 text-purple-100"
                  : t.tone === "badge"
                    ? "border-amber-400/60 bg-amber-950/90 text-amber-100"
                    : "border-cyan-400/50 bg-slate-900/95 text-cyan-100"
              }`}
            >
              {t.tone === "level" ? (
                <Sparkles className="h-5 w-5 text-purple-300 shrink-0" />
              ) : t.tone === "badge" ? (
                <Award className="h-5 w-5 text-amber-300 shrink-0" />
              ) : (
                <Zap className="h-5 w-5 text-cyan-300 shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold leading-tight">{t.title}</div>
                <div className="text-xs opacity-80">{t.subtitle}</div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
