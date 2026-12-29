import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function levelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  // Progressive RPG XP curve: level n requires 250 * n^1.4 cumulative XP delta
  let level = 1;
  let totalRequired = 0;
  while (level < 100) {
    const step = Math.round(200 + (level - 1) * 120 + Math.pow(level - 1, 1.35) * 25);
    if (xp < totalRequired + step) {
      const currentLevelXp = xp - totalRequired;
      const progressPct = Math.min(100, Math.round((currentLevelXp / step) * 100));
      return {
        level,
        title: titleForLevel(level),
        currentLevelXp,
        nextLevelXp: step,
        progressPct,
      };
    }
    totalRequired += step;
    level += 1;
  }
  return {
    level: 100,
    title: "Principal Data Architect",
    currentLevelXp: 0,
    nextLevelXp: 1,
    progressPct: 100,
  };
}

export function titleForLevel(level: number): string {
  if (level >= 30) return "Principal Data Engineer";
  if (level >= 22) return "Staff Pipeline Architect";
  if (level >= 16) return "Senior Data Engineer";
  if (level >= 11) return "ETL Systems Builder";
  if (level >= 7) return "Data Wrangler";
  if (level >= 4) return "Python Apprentice";
  return "Zero-Day Recruit";
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatStudyTime(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs === 0) return `${mins}m`;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
