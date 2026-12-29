"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  Bot,
  CheckCircle2,
  Eye,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Trash2,
  XCircle,
} from "lucide-react";
import { usePyodide, PyRunResult } from "@/hooks/usePyodide";
import { useAuth } from "./AuthProvider";
import { formatDuration } from "@/lib/utils";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-[#0b1020] text-xs text-slate-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-cyan-400" /> Loading Monaco Editor...
    </div>
  ),
});

interface PythonWorkbenchProps {
  initialCode: string;
  code?: string;
  onCodeChange?: (val: string) => void;
  height?: string;
  files?: Record<string, string>;
  testHarness?: string;
  hints?: string[];
  solutionCode?: string;
  solutionLocked?: boolean;
  onRunComplete?: (result: PyRunResult, currentCode: string) => void;
  showStdin?: boolean;
  contextLabel?: string;
}

export function PythonWorkbench({
  initialCode,
  code: controlledCode,
  onCodeChange,
  height = "340px",
  files,
  testHarness,
  hints,
  solutionCode,
  solutionLocked,
  onRunComplete,
  showStdin = false,
  contextLabel,
}: PythonWorkbenchProps) {
  const { user, openMentor } = useAuth();
  const { status, statusMessage, runPython, stopExecution } = usePyodide(user?.pyodideBaseUrl);
  const [internalCode, setInternalCode] = useState(initialCode);
  const [stdinText, setStdinText] = useState("");
  const [result, setResult] = useState<PyRunResult | null>(null);
  const [hintIdx, setHintIdx] = useState(-1);
  const [showSolution, setShowSolution] = useState(false);

  const currentCode = controlledCode !== undefined ? controlledCode : internalCode;
  const updateCode = (val: string) => {
    setInternalCode(val);
    onCodeChange?.(val);
  };

  const handleRun = async (withTests: boolean) => {
    const res = await runPython({
      code: currentCode,
      stdinText,
      files,
      testHarness: withTests ? testHarness : undefined,
    });
    setResult(res);
    if (withTests) {
      onRunComplete?.(res, currentCode);
    }
  };

  const busy = status === "loading" || status === "running";
  const passedCount = result?.tests ? result.tests.filter((t) => t.passed).length : 0;
  const totalCount = result?.tests ? result.tests.length : 0;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#080d1d] overflow-hidden shadow-xl">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-3 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              status === "ready"
                ? "bg-emerald-400"
                : status === "error"
                  ? "bg-rose-400"
                  : busy
                    ? "bg-amber-400 animate-pulse"
                    : "bg-slate-500"
            }`}
          />
          <span className="text-[11px] font-medium text-slate-300">{statusMessage}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => updateCode(initialCode)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
            title="Reset starter code"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            onClick={() => setResult(null)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
          <button
            onClick={() =>
              openMentor({
                context: contextLabel || "Python Code Workbench",
                code: currentCode,
                prompt: "Review my Python code for correctness, edge cases, and performance.",
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-950/50 px-2.5 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-900/60"
          >
            <Bot className="h-3.5 w-3.5" /> Review
          </button>
          {busy ? (
            <button
              onClick={stopExecution}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
            >
              <Square className="h-3 w-3" /> Stop
            </button>
          ) : (
            <>
              <button
                onClick={() => handleRun(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Run Code
              </button>
              {testHarness && (
                <button
                  onClick={() => handleRun(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Run Tests
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Monaco Editor */}
      <div style={{ height }} className="w-full border-b border-slate-800">
        <MonacoEditor
          height="100%"
          defaultLanguage="python"
          theme="vs-dark"
          value={currentCode}
          onChange={(v) => updateCode(v ?? "")}
          options={{
            minimap: { enabled: false },
            fontSize: user?.editorFontSize || 14,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 4,
            insertSpaces: true,
            padding: { top: 12 },
            lineNumbersMinChars: 3,
          }}
        />
      </div>

      {/* Optional stdin */}
      {showStdin && (
        <div className="border-b border-slate-800 bg-slate-950/60 px-3 py-2">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Standard Input (stdin)
          </label>
          <textarea
            value={stdinText}
            onChange={(e) => setStdinText(e.target.value)}
            rows={2}
            placeholder="Lines supplied to input() calls..."
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono-code text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      )}

      {/* Hints & Solution */}
      {(hints?.length || (solutionCode && !solutionLocked)) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 bg-slate-900/40 px-3 py-2">
          {hints?.length ? (
            <button
              onClick={() => setHintIdx((prev) => Math.min(hints.length - 1, prev + 1))}
              className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {hintIdx < 0 ? "Show Hint" : `Next Hint (${hintIdx + 1}/${hints.length})`}
            </button>
          ) : null}
          {solutionCode && !solutionLocked && (
            <button
              onClick={() => setShowSolution((s) => !s)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" /> {showSolution ? "Hide Solution" : "View Solution"}
            </button>
          )}
          {hintIdx >= 0 && hints && (
            <div className="w-full rounded-lg border border-amber-500/25 bg-amber-950/30 px-3 py-2 text-xs text-amber-100 mt-1">
              <strong className="text-amber-300">Hint {hintIdx + 1}:</strong> {hints[hintIdx]}
            </div>
          )}
          {showSolution && solutionCode && (
            <pre className="w-full mt-1 overflow-x-auto rounded-lg border border-cyan-500/30 bg-[#050814] p-3 font-mono-code text-xs text-cyan-200">
              {solutionCode}
            </pre>
          )}
        </div>
      )}

      {/* Output Console */}
      <div className="min-h-[120px] max-h-[280px] overflow-y-auto bg-[#050814] p-3 font-mono-code text-xs">
        <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-widest text-slate-500">
          <span>Output Console (Pyodide WASM Sandbox)</span>
          {result && (
            <span className="text-cyan-400">Executed in {formatDuration(result.executionMs)}</span>
          )}
        </div>

        {!result && !busy && (
          <p className="text-slate-500">Click &quot;Run Code&quot; or &quot;Run Tests&quot; to execute real Python 3 inside your browser WebAssembly sandbox.</p>
        )}

        {busy && (
          <div className="flex items-center gap-2 text-cyan-300 py-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{statusMessage}</span>
          </div>
        )}

        {result && (
          <div className="space-y-3">
            {result.stdout && (
              <pre className="whitespace-pre-wrap text-emerald-300">{result.stdout}</pre>
            )}
            {result.stderr && (
              <pre className="whitespace-pre-wrap text-amber-300">{result.stderr}</pre>
            )}
            {result.error && (
              <pre className="whitespace-pre-wrap rounded-lg border border-rose-500/40 bg-rose-950/40 p-2.5 text-rose-200">
                {result.error}
              </pre>
            )}
            {!result.stdout && !result.stderr && !result.error && !result.tests && (
              <p className="text-slate-400">(Finished with no stdout output)</p>
            )}

            {result.tests && result.tests.length > 0 && (
              <div className="space-y-2 pt-1">
                <div
                  className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-bold ${
                    passedCount === totalCount && !result.error
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  }`}
                >
                  {passedCount === totalCount && !result.error ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  Tests Passed: {passedCount} / {totalCount}
                </div>
                <div className="grid gap-1.5">
                  {result.tests.map((t, i) => (
                    <div
                      key={i}
                      className={`rounded-lg border px-3 py-2 ${
                        t.passed
                          ? "border-emerald-500/30 bg-emerald-950/25"
                          : "border-rose-500/30 bg-rose-950/25"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {t.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-400" />
                        )}
                        <span className={t.passed ? "text-emerald-200" : "text-rose-200"}>{t.name}</span>
                      </div>
                      {!t.passed && (
                        <div className="mt-1 pl-5 text-[11px] text-slate-300 space-y-0.5">
                          <div>Expected: <span className="text-emerald-300">{t.expected}</span></div>
                          <div>Actual: <span className="text-rose-300">{t.actual}</span></div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
