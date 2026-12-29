/* eslint-disable no-restricted-globals */
// Isolated Pyodide WebAssembly Python Worker for Python Engineer Academy.
// Executes learner code completely inside the browser sandbox with stdout/stderr capture,
// virtual filesystem seeding, input() support, and test harness execution.

let pyodide = null;
let pyodideReadyPromise = null;
let currentBaseUrl = "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/";

async function ensurePyodide(baseUrl) {
  const targetUrl = (baseUrl || currentBaseUrl).replace(/\/?$/, "/");
  if (pyodide && currentBaseUrl === targetUrl) {
    return pyodide;
  }
  currentBaseUrl = targetUrl;
  pyodideReadyPromise = (async () => {
    self.postMessage({ type: "status", status: "loading", message: "Booting Python 3 WebAssembly runtime..." });
    importScripts(targetUrl + "pyodide.js");
    const instance = await self.loadPyodide({ indexURL: targetUrl });
    pyodide = instance;
    self.postMessage({ type: "status", status: "ready", message: "Python 3 WASM ready" });
    return instance;
  })();
  try {
    return await pyodideReadyPromise;
  } catch (err) {
    pyodideReadyPromise = null;
    pyodide = null;
    throw err;
  }
}

function writeVirtualFiles(py, files) {
  if (!files || typeof files !== "object") return;
  for (const [filepath, content] of Object.entries(files)) {
    const safePath = String(filepath).replace(/^\/+/, "");
    const parts = safePath.split("/");
    if (parts.length > 1) {
      let dir = "";
      for (let i = 0; i < parts.length - 1; i++) {
        dir += (dir ? "/" : "") + parts[i];
        try {
          py.FS.mkdir(dir);
        } catch (_e) {
          // Directory already exists
        }
      }
    }
    py.FS.writeFile(safePath, String(content), { encoding: "utf8" });
  }
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  const { id, type, code, stdinText, files, testHarness, baseUrl } = msg;

  if (type === "init") {
    try {
      await ensurePyodide(baseUrl);
      self.postMessage({ id, type: "init_done", ok: true });
    } catch (err) {
      self.postMessage({
        id,
        type: "init_done",
        ok: false,
        error: err && err.message ? err.message : String(err),
      });
    }
    return;
  }

  if (type === "run") {
    const started = performance.now();
    try {
      const py = await ensurePyodide(baseUrl);
      writeVirtualFiles(py, files);

      // Prepare Python runner with stdout/stderr capture & stdin mock
      py.globals.set("__pea_user_code__", String(code || ""));
      py.globals.set("__pea_stdin__", String(stdinText || ""));
      py.globals.set("__pea_harness__", testHarness ? String(testHarness) : "");

      const driver = `
import sys, io, json, traceback, time

__pea_stdout = io.StringIO()
__pea_stderr = io.StringIO()
__pea_stdin_buf = io.StringIO(__pea_stdin__)
__pea_orig_out, __pea_orig_err, __pea_orig_in = sys.stdout, sys.stderr, sys.stdin
sys.stdout = __pea_stdout
sys.stderr = __pea_stderr
sys.stdin = __pea_stdin_buf

__pea_ns = {"__name__": "__main__"}
__pea_error = None
__pea_tests = None
__pea_t0 = time.perf_counter()

try:
    exec(compile(__pea_user_code__, "<learner_code>", "exec"), __pea_ns)
    if __pea_harness__.strip():
        __pea_test_ns = dict(__pea_ns)
        __pea_test_ns["__pea_results__"] = []
        exec(compile(__pea_harness__, "<test_harness>", "exec"), __pea_test_ns)
        __pea_tests = __pea_test_ns.get("__pea_results__", [])
except SystemExit as _se:
    if _se.code not in (0, None):
        __pea_error = f"SystemExit: {_se.code}"
except Exception:
    __pea_error = traceback.format_exc()
finally:
    __pea_elapsed_ms = (time.perf_counter() - __pea_t0) * 1000.0
    sys.stdout, sys.stderr, sys.stdin = __pea_orig_out, __pea_orig_err, __pea_orig_in

json.dumps({
    "stdout": __pea_stdout.getvalue(),
    "stderr": __pea_stderr.getvalue(),
    "error": __pea_error,
    "tests": __pea_tests,
    "elapsed_ms": round(__pea_elapsed_ms, 2)
})
`;
      const rawJson = await py.runPythonAsync(driver);
      const parsed = JSON.parse(rawJson);
      const totalMs = Math.round((performance.now() - started) * 100) / 100;
      self.postMessage({
        id,
        type: "result",
        ok: !parsed.error,
        stdout: parsed.stdout || "",
        stderr: parsed.stderr || "",
        error: parsed.error || null,
        tests: parsed.tests || null,
        executionMs: parsed.elapsed_ms || totalMs,
      });
    } catch (err) {
      self.postMessage({
        id,
        type: "result",
        ok: false,
        stdout: "",
        stderr: "",
        error: err && err.message ? err.message : String(err),
        tests: null,
        executionMs: Math.round(performance.now() - started),
      });
    }
  }
};
