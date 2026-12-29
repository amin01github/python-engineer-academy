"use client";

import React, { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { formatStudyTime } from "@/lib/utils";

const IDLE_LIMIT_MS = 2 * 60 * 1000; // Pause counting after 2 min of inactivity
const SYNC_INTERVAL_SEC = 30; // Persist to server every 30 active seconds

export function StudyTimeTracker() {
  const { user } = useAuth();
  const [displaySeconds, setDisplaySeconds] = useState<number>(user?.todayStudySeconds ?? 0);
  const lastActivityRef = useRef<number>(Date.now());
  const pendingRef = useRef<number>(0);

  useEffect(() => {
    setDisplaySeconds(user?.todayStudySeconds ?? 0);
  }, [user?.id, user?.todayStudySeconds]);

  useEffect(() => {
    if (!user) return;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const flush = async (useBeacon = false) => {
      const toSend = Math.min(120, Math.floor(pendingRef.current));
      if (toSend < 5) return;
      pendingRef.current -= toSend;

      if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify({ seconds: toSend })], {
          type: "application/json",
        });
        navigator.sendBeacon("/api/time/heartbeat", blob);
        return;
      }

      try {
        const res = await fetch("/api/time/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seconds: toSend }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.todaySeconds === "number") {
            setDisplaySeconds(data.todaySeconds);
          }
        }
      } catch {
        // Retry on next heartbeat
        pendingRef.current += toSend;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush(true);
      } else {
        markActive();
      }
    };

    const events = ["mousemove", "keydown", "mousedown", "scroll", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);

    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastActivityRef.current > IDLE_LIMIT_MS) return;

      pendingRef.current += 1;
      setDisplaySeconds((prev) => prev + 1);
      if (pendingRef.current >= SYNC_INTERVAL_SEC) {
        flush(false);
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      document.removeEventListener("visibilitychange", onVisibility);
      flush(true);
    };
  }, [user]);

  if (!user) return null;

  const goalSec = Math.max(1800, Math.round((user.dailyGoalHours || 6) * 3600));
  const pct = Math.min(100, Math.round((displaySeconds / goalSec) * 100));

  return (
    <div className="mt-2.5 pt-2 border-t border-slate-800/80">
      <div className="flex items-center justify-between text-[10px]">
        <span className="inline-flex items-center gap-1 text-slate-400">
          <Clock className="h-3 w-3 text-emerald-400" /> Today
        </span>
        <span className="font-mono-code font-semibold text-emerald-300">
          {formatStudyTime(displaySeconds)} / {user.dailyGoalHours}h
        </span>
      </div>
      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
