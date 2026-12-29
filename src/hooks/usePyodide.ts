"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface PyTestResult {
  name: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface PyRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string | null;
  tests: PyTestResult[] | null;
  executionMs: number;
}

export type PyStatus = "idle" | "loading" | "ready" | "running" | "error";

interface PendingRequest {
  resolve: (res: PyRunResult) => void;
  timeoutId: ReturnType<typeof setTimeout>;
}

const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_PYODIDE_BASE_URL ||
  "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/";

export function usePyodide(customBaseUrl?: string) {
  const baseUrl = customBaseUrl || DEFAULT_BASE_URL;
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Map<number, PendingRequest>>(new Map());
  const counterRef = useRef(0);
  const [status, setStatus] = useState<PyStatus>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("Python 3 WASM ready on demand");

  const teardownWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    pendingRef.current.forEach((p) => {
      clearTimeout(p.timeoutId);
      p.resolve({
        ok: false,
        stdout: "",
        stderr: "",
        error: "Execution interrupted or timed out (possible infinite loop).",
        tests: null,
        executionMs: 0,
      });
    });
    pendingRef.current.clear();
  }, []);

  const ensureWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker("/pyodide-worker.js");
    worker.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === "status") {
        setStatus(msg.status === "ready" ? "ready" : "loading");
        setStatusMessage(msg.message || "");
        return;
      }
      if (msg.type === "result" && typeof msg.id === "number") {
        const req = pendingRef.current.get(msg.id);
        if (req) {
          clearTimeout(req.timeoutId);
          pendingRef.current.delete(msg.id);
          setStatus("ready");
          setStatusMessage("Python 3 WASM ready");
          req.resolve({
            ok: Boolean(msg.ok),
            stdout: String(msg.stdout || ""),
            stderr: String(msg.stderr || ""),
            error: msg.error || null,
            tests: msg.tests || null,
            executionMs: Number(msg.executionMs || 0),
          });
        }
      }
      if (msg.type === "init_done") {
        if (msg.ok) {
          setStatus("ready");
          setStatusMessage("Python 3 WASM ready");
        } else {
          setStatus("error");
          setStatusMessage(msg.error || "Failed to load Pyodide runtime");
        }
      }
    };
    worker.onerror = (err) => {
      setStatus("error");
      setStatusMessage(err.message || "Python worker crashed");
    };
    workerRef.current = worker;
    return worker;
  }, []);

  const runPython = useCallback(
    async (opts: {
      code: string;
      stdinText?: string;
      files?: Record<string, string>;
      testHarness?: string;
      timeoutMs?: number;
    }): Promise<PyRunResult> => {
      const worker = ensureWorker();
      const id = ++counterRef.current;
      // Allow extra time if Pyodide WASM needs its first-time download
      const timeoutMs = opts.timeoutMs ?? (status === "ready" ? 8000 : 45000);
      setStatus((prev) => (prev === "idle" ? "loading" : "running"));
      if (status === "idle") {
        setStatusMessage("Loading Python 3 WebAssembly runtime (first run only)...");
      }

      return new Promise<PyRunResult>((resolve) => {
        const timeoutId = setTimeout(() => {
          pendingRef.current.delete(id);
          teardownWorker();
          setStatus("error");
          setStatusMessage("Execution timed out — worker terminated safely.");
          resolve({
            ok: false,
            stdout: "",
            stderr: "",
            error: `ExecutionTimeoutError: exceeded ${Math.round(timeoutMs / 1000)}s sandbox limit. Check for infinite loops or verify network access to load Pyodide WASM (${baseUrl}).`,
            tests: null,
            executionMs: timeoutMs,
          });
        }, timeoutMs);

        pendingRef.current.set(id, { resolve, timeoutId });
        worker.postMessage({
          id,
          type: "run",
          code: opts.code,
          stdinText: opts.stdinText || "",
          files: opts.files || {},
          testHarness: opts.testHarness || "",
          baseUrl,
        });
      });
    },
    [baseUrl, ensureWorker, status, teardownWorker]
  );

  const stopExecution = useCallback(() => {
    teardownWorker();
    setStatus("idle");
    setStatusMessage("Execution stopped. Click Run to restart Python runtime.");
  }, [teardownWorker]);

  useEffect(() => {
    return () => {
      teardownWorker();
    };
  }, [teardownWorker]);

  return { status, statusMessage, runPython, stopExecution };
}
