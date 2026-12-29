import { InterviewQuestion } from "@/lib/types";

export const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  {
    slug: "mutable-default-args",
    category: "Functions",
    difficulty: "Intermediate",
    modes: ["quick", "technical"],
    question: "What is wrong with `def add_item(item, bucket=[])` in Python, and how do you fix it?",
    expectedAnswer: "Default arguments are evaluated once at function definition time, not on each call, so all calls share the same list. Default to `None` and initialize a fresh list inside the function.",
    explanation: "In CPython, default parameter values are stored on `fn.__defaults__`. Mutating a list/dict default leaks state across unrelated calls — a subtle production bug in batch jobs.",
    codeExample: `def add_item(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket`,
    followUps: ["Where does Python store default argument values?", "Is `def f(x=0)` safe?"],
    commonMistakes: ["Saying defaults are re-evaluated on every call", "Forgetting `bucket is None` and writing `if not bucket:` (breaks intentional empty list passed in)"],
    seniorSignals: ["Mentions `__defaults__`", "Uses `is None` sentinel pattern", "Connects to cross-request state leaks in workers"],
    rubricKeywords: ["definition", "once", "shared", "none", "state", "mutate", "is none"],
    xpReward: 150,
  },
  {
    slug: "list-vs-generator",
    category: "Python for Data Engineering",
    difficulty: "Intermediate",
    modes: ["quick", "technical", "experienced"],
    question: "Explain the difference between a list and a generator when processing a 20GB log file.",
    expectedAnswer: "A list eagerly loads all rows into RAM (O(n) memory) and can trigger OOM kills on 20GB files. A generator yields one record lazily at a time (O(1) memory) and is single-pass.",
    explanation: "Generators preserve frame state between `next()` calls, letting you chain extract → parse → filter → batch-write pipelines inside tiny containers.",
    codeExample: `def iter_errors(path: str):
    with open(path, encoding="utf-8") as f:
        for line in f:
            if "[ERROR]" in line:
                yield line.strip()`,
    followUps: ["Can you index or iterate a generator twice?", "When would a list still be better?"],
    commonMistakes: ["Claiming generators are always faster in raw CPU time", "Forgetting generators exhaust after one pass"],
    seniorSignals: ["Explicit O(1) vs O(n) memory analysis", "Mentions OOM / Exit Code 137", "Combines generators with chunked bulk DB inserts"],
    rubricKeywords: ["memory", "lazy", "yield", "oom", "single", "o(1)", "o(n)", "stream"],
    xpReward: 150,
  },
  {
    slug: "is-vs-equals",
    category: "Python Fundamentals",
    difficulty: "Beginner",
    modes: ["quick", "technical"],
    question: "What is the difference between `==` and `is` in Python?",
    expectedAnswer: "`==` checks value equality (`__eq__`), whereas `is` checks object identity (whether both names point to the exact same object in memory, i.e., `id(a) == id(b)`).",
    explanation: "Use `is None` / `is not None` for singleton checks. Never use `is` for comparing arbitrary ints or strings because CPython's small-int caching (-5..256) creates misleading results.",
    codeExample: `a = [1, 2]
b = [1, 2]
print(a == b)  # True (equal values)
print(a is b)  # False (different objects)`,
    followUps: ["Why does `256 is 256` return True while `257 is 257` may return False?"],
    commonMistakes: ["Thinking `is` is a faster replacement for `==`"],
    seniorSignals: ["Mentions `id()`, `__eq__`, small-int interning, and `None` singleton safety"],
    rubricKeywords: ["value", "equality", "identity", "memory", "id", "none"],
    xpReward: 120,
  },
  {
    slug: "shallow-vs-deep-copy",
    category: "Data Structures",
    difficulty: "Intermediate",
    modes: ["quick", "technical"],
    question: "Explain shallow copy vs deep copy with a nested JSON/dict example.",
    expectedAnswer: "Shallow copy creates a new outer container but keeps references to inner mutable objects; mutating a nested list/dict affects both copies. Deep copy recursively clones all nested mutable objects.",
    explanation: "In ETL transforms, mutating a template dict copied with `.copy()` silently corrupts earlier records sharing the same nested `metadata` dict.",
    codeExample: `import copy
template = {"tags": ["raw"]}
s = template.copy()
d = copy.deepcopy(template)
s["tags"].append("bad")
# template["tags"] is now ["raw", "bad"], d["tags"] is ["raw"]`,
    followUps: ["What is the performance/memory cost of `deepcopy` on millions of rows?"],
    commonMistakes: ["Assuming `dict.copy()` or `list[:]` isolates nested dicts"],
    seniorSignals: ["Notes reference aliasing AND warns against `deepcopy` inside hot tight loops"],
    rubricKeywords: ["outer", "nested", "reference", "recursive", "deepcopy", "mutate"],
    xpReward: 140,
  },
  {
    slug: "gil-impact",
    category: "Advanced Python",
    difficulty: "Senior (4+ yr)",
    modes: ["technical", "experienced"],
    question: "What is Python's GIL, and how do you choose between threading, multiprocessing, and asyncio for a Data Engineering workload?",
    expectedAnswer: "The Global Interpreter Lock (GIL) ensures only one thread executes Python bytecode at a time in standard CPython. Use `asyncio`/`ThreadPoolExecutor` for I/O-bound work (APIs, DB queries, S3), and `ProcessPoolExecutor` / vectorized C-extensions (NumPy, Pandas, Polars) / PySpark for CPU-bound work.",
    explanation: "During I/O waits, Python releases the GIL, so threads and async achieve massive concurrency. For heavy CPU parsing or math, processes bypass the GIL across multiple cores (with IPC serialization cost).",
    codeExample: `from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
# I/O-bound API calls -> ThreadPoolExecutor / asyncio
# CPU-bound heavy parsing -> ProcessPoolExecutor`,
    followUps: ["How does NumPy escape the GIL?", "What is the IPC overhead of multiprocessing?"],
    commonMistakes: ["Saying multithreading speeds up pure-Python CPU loops", "Using multiprocessing for 500 lightweight HTTP calls"],
    seniorSignals: ["Separates I/O-bound vs CPU-bound", "Mentions IPC/pickle overhead, asyncio backpressure, and C-extensions releasing GIL"],
    rubricKeywords: ["gil", "bytecode", "i/o", "cpu", "multiprocessing", "asyncio", "thread", "serialization"],
    xpReward: 180,
  },
  {
    slug: "idempotent-etl-retry",
    category: "System Design Scenarios",
    difficulty: "Senior (4+ yr)",
    modes: ["quick", "experienced"],
    question: "Your daily ETL job failed halfway through loading 5 million rows into PostgreSQL. If you rerun it right now, how do you guarantee zero duplicates and zero partial data?",
    expectedAnswer: "Design the load to be idempotent and atomic: load into a staging table (or partition), validate row counts/schemas, then perform an atomic `UPSERT` (`ON CONFLICT DO UPDATE`) or transactional partition swap/overwrite keyed by natural primary key + run date.",
    explanation: "Blind `INSERT` on retry creates duplicates; partial commits leave analytics dashboards corrupted.",
    codeExample: `# Pattern: Stage -> Validate -> Atomic Upsert / Swap
# BEGIN;
# DELETE FROM fact_orders WHERE order_date = :batch_date;
# INSERT INTO fact_orders SELECT * FROM stg_orders;
# COMMIT;`,
    followUps: ["How do you handle late-arriving updates from 3 days ago?", "What if the source API itself has no unique ID?"],
    commonMistakes: ["Saying 'just truncate the entire table'", "Ignoring transaction boundaries"],
    seniorSignals: ["Mentions staging tables, atomic swap/upsert, natural composite keys, idempotency, watermark/lookback window"],
    rubricKeywords: ["idempotent", "staging", "upsert", "transaction", "atomic", "partition", "duplicate", "watermark"],
    xpReward: 200,
  },
  {
    slug: "api-failure-retry",
    category: "Production Debugging",
    difficulty: "Senior (4+ yr)",
    modes: ["technical", "experienced"],
    question: "An upstream REST API starts returning intermittent HTTP 429 and 503 errors during ingestion. How do you harden your Python client?",
    expectedAnswer: "Implement bounded retries with exponential backoff + jitter, honor the `Retry-After` header for 429s, set explicit connect/read timeouts, distinguish retryable errors (429/5xx/timeouts) from fatal errors (400/401/403), persist checkpoints/cursors, and route poisoned payloads to a DLQ.",
    explanation: "Immediate tight retries create a thundering herd that makes the outage worse. Checkpointing avoids restarting a 2-hour backfill from page 1.",
    codeExample: `import random, time
for attempt in range(5):
    # ... request with timeout=(5, 30)
    delay = min(60, (2 ** attempt) + random.uniform(0, 1))
    time.sleep(delay)`,
    followUps: ["Why is jitter critical in distributed workers?", "When do you add a circuit breaker?"],
    commonMistakes: ["Retrying 400 Bad Request endlessly", "No timeout on `requests.get()`"],
    seniorSignals: ["Exponential backoff + jitter", "Retry-After header", "Explicit timeouts", "Cursor checkpointing & DLQ"],
    rubricKeywords: ["backoff", "jitter", "429", "timeout", "retry-after", "checkpoint", "dlq", "fatal"],
    xpReward: 190,
  },
  {
    slug: "pyspark-data-skew",
    category: "PySpark",
    difficulty: "Senior (4+ yr)",
    modes: ["quick", "technical", "experienced"],
    question: "In your PySpark job, 199 of 200 tasks finish in 10 seconds, while 1 task runs for 45 minutes and spills to disk. Diagnose and fix it.",
    expectedAnswer: "This is classic data skew caused by a hot join/groupBy key (often NULL, 'UNKNOWN', or a mega-customer). Diagnose via Spark UI task duration percentiles and key distribution. Fix by filtering/isolating NULLs, using BroadcastHashJoin if one side is small, enabling AQE skew join optimization, or salting the skewed key.",
    explanation: "A single executor receives a massive partition during shuffle, causing GC pauses, disk spill, or OOM.",
    codeExample: `# Salting pattern for skewed join key
# skewed = df.withColumn("salt", (F.rand() * 16).cast("int"))
# Explode small dim side across 0..15 and join on (key, salt)`,
    followUps: ["What does `spark.sql.adaptive.skewJoin.enabled` do internally?", "Why does salting work for joins vs aggregations?"],
    commonMistakes: ["Just throwing more executors at the job (doesn't split a single hot key!)", "Calling `repartition()` on the same skewed key"],
    seniorSignals: ["Names Spark UI straggler symptoms", "NULL key filtering", "Broadcast vs AQE vs Salting trade-offs"],
    rubricKeywords: ["skew", "hot key", "null", "broadcast", "salt", "aqe", "shuffle", "spill"],
    xpReward: 200,
  },
  {
    slug: "repartition-vs-coalesce",
    category: "PySpark",
    difficulty: "Intermediate",
    modes: ["quick", "technical"],
    question: "What is the difference between `repartition()` and `coalesce()` in PySpark?",
    expectedAnswer: "`repartition(n)` triggers a full shuffle to evenly redistribute data (can increase or decrease partitions). `coalesce(n)` only reduces partitions by merging existing ones without a full shuffle (faster, but can create skew if uneven).",
    explanation: "Engineers often call `coalesce(1)` before writing small final outputs — careful, because coalescing too early pushes upstream computation onto fewer cores!",
    codeExample: `df_even = df.repartition(200, "event_date")  # full shuffle
df_small = df.coalesce(10)                   # narrow merge`,
    followUps: ["When can `coalesce()` hurt upstream parallelism?"],
    commonMistakes: ["Saying `coalesce()` can increase partition count"],
    seniorSignals: ["Explains full shuffle vs narrow transform and mentions Catalyst pushing coalesce upstream"],
    rubricKeywords: ["shuffle", "increase", "decrease", "narrow", "skew", "merge"],
    xpReward: 150,
  },
  {
    slug: "decorators-etl",
    category: "Functions",
    difficulty: "Intermediate",
    modes: ["technical"],
    question: "How do decorators work in Python, and give two real-world Data Engineering uses.",
    expectedAnswer: "A decorator is a higher-order function that wraps another function to add behavior without modifying its body. Always use `@functools.wraps(fn)` to preserve metadata. Real uses: retry with backoff, execution timing/metrics, and structured logging.",
    explanation: "Decorators separate operational boilerplate from pure transformation logic, improving testability.",
    codeExample: `import functools, time
def timed(fn):
    @functools.wraps(fn)
    def wrap(*args, **kwargs):
        t0 = time.perf_counter()
        try: return fn(*args, **kwargs)
        finally: print(f"{fn.__name__}: {time.perf_counter()-t0:.3f}s")
    return wrap`,
    followUps: ["Why is `@functools.wraps` important for debugging and pickling?"],
    commonMistakes: ["Calling `fn()` immediately when defining the decorator instead of inside `wrapper`"],
    seniorSignals: ["Mentions `wraps`, `*args/**kwargs`, `try/finally` timing, and separation of concerns"],
    rubricKeywords: ["higher-order", "wrapper", "wraps", "retry", "logging", "timing"],
    xpReward: 150,
  },
  {
    slug: "context-managers-db",
    category: "Advanced Python",
    difficulty: "Intermediate",
    modes: ["quick", "technical"],
    question: "How do context managers (`with` statement) work and why are they mandatory for database connections and files?",
    expectedAnswer: "Context managers implement `__enter__` and `__exit__` (or use `@contextlib.contextmanager`). `__exit__` always runs even if an exception occurs, guaranteeing transactions roll back/commit and sockets/file descriptors close with zero leaks.",
    explanation: "Leaked DB connections quickly exhaust pool limits in production Airflow/API services.",
    codeExample: `from contextlib import contextmanager
@contextmanager
def db_tx(conn):
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise`,
    followUps: ["What happens if `__exit__` returns `True`?"],
    commonMistakes: ["Closing files only after the happy-path line without `try/finally` or `with`"],
    seniorSignals: ["Explains commit/rollback semantics and exception suppression hazard if `__exit__` returns True"],
    rubricKeywords: ["__enter__", "__exit__", "exception", "leak", "rollback", "cleanup"],
    xpReward: 150,
  },
  {
    slug: "million-records-memory",
    category: "Performance Optimization",
    difficulty: "Senior (4+ yr)",
    modes: ["quick", "experienced"],
    question: "A Python script transforming 10 million CSV rows into aggregates runs out of RAM and takes 40 minutes. How would you optimize it step by step?",
    expectedAnswer: "1) Profile first (`cProfile`, `tracemalloc`). 2) Stop loading all rows into lists or using Pandas `iterrows()` — stream via generators or `chunksize`. 3) Use dict/Counter O(1) aggregations instead of O(n²) scans. 4) Specify tight dtypes / columnar Parquet. 5) Switch to vectorized Pandas/Polars/DuckDB or PySpark if single-node RAM/CPU is saturated.",
    explanation: "Measure before optimizing: algorithmic fixes (O(n²) -> O(n)) and eliminating Python object-per-row overhead usually yield 10x–100x gains before adding distributed clusters.",
    codeExample: `# Streaming aggregation: O(unique_keys) memory
totals = {}
for chunk in pd.read_csv("huge.csv", chunksize=100_000, usecols=["region", "amt"]):
    for k, v in chunk.groupby("region")["amt"].sum().items():
        totals[k] = totals.get(k, 0) + v`,
    followUps: ["When would DuckDB/Polars beat PySpark?", "How do you pick the optimal chunk size?"],
    commonMistakes: ["Immediately jumping to a 20-node Spark cluster without profiling", "Calling `df.iterrows()`"],
    seniorSignals: ["Profile-first mindset", "Mentions `usecols`, `chunksize`, vectorization, DuckDB/Polars, Parquet"],
    rubricKeywords: ["profile", "stream", "chunk", "generator", "vectorize", "dtype", "parquet", "iterrows"],
    xpReward: 200,
  },
  {
    slug: "solid-etl-oop",
    category: "OOP",
    difficulty: "Intermediate",
    modes: ["technical"],
    question: "How would you apply Composition over Inheritance and SOLID principles to design a reusable ETL pipeline?",
    expectedAnswer: "Define clean abstract interfaces (`ABC` or `Protocol`) for `Extractor`, `Transformer`, and `Loader` (DIP/OCP). Compose a `Pipeline(extractor, transformers, loader)` via dependency injection rather than building brittle deep inheritance trees like `S3ToPostgresJsonETL`.",
    explanation: "Composition lets you mix-and-match sources/sinks and swap in fake mocks during unit testing without touching production connectors.",
    codeExample: `class Pipeline:
    def __init__(self, extractor, loader, validators=None):
        self.extractor = extractor
        self.loader = loader
        self.validators = validators or []
    def run(self):
        rows = self.extractor.read()
        for v in self.validators:
            rows = v.apply(rows)
        return self.loader.write(rows)`,
    followUps: ["How does this make pytest unit testing dramatically easier?"],
    commonMistakes: ["Creating giant God classes doing HTTP + parsing + SQL in one method"],
    seniorSignals: ["Names SRP, OCP, DIP", "Highlights mockable dependency injection for unit tests"],
    rubricKeywords: ["composition", "interface", "dependency injection", "srp", "mock", "test"],
    xpReward: 160,
  },
  {
    slug: "data-quality-prod",
    category: "Python for Data Engineering",
    difficulty: "Senior (4+ yr)",
    modes: ["quick", "experienced"],
    question: "Upstream silently changed a column type from integer cents to dollar strings and dropped 30% of rows. How do you catch this before dashboards break?",
    expectedAnswer: "Enforce data contracts at ingestion: strict schema/type validation, null-rate thresholds, row-count anomaly checks (vs rolling 7-day baseline), and freshness SLAs. Route invalid rows to quarantine/DLQ, block promotion from Bronze→Silver/Gold on critical threshold breaches, and emit structured alerts with lineage.",
    explanation: "Silent bad data is worse than a loud pipeline crash because executives make decisions on wrong numbers.",
    codeExample: `# Circuit breaker gate before publishing Gold table
if invalid_ratio > 0.02 or row_count < expected_min:
    alert_oncall(batch_id, invalid_ratio, row_count)
    raise DataQualityBreach("Blocked promotion to Gold")`,
    followUps: ["How do you distinguish a real holiday traffic dip from a broken extractor?"],
    commonMistakes: ["Dropping invalid rows silently without alerting or DLQ storage"],
    seniorSignals: ["Contract checks, quarantine/DLQ, rolling anomaly thresholds, Bronze/Silver/Gold promotion gate"],
    rubricKeywords: ["schema", "contract", "quarantine", "dlq", "row count", "threshold", "alert", "bronze"],
    xpReward: 190,
  },
  {
    slug: "hash-map-vs-sort",
    category: "Algorithms",
    difficulty: "Intermediate",
    modes: ["quick", "technical"],
    question: "How do you deduplicate 10 million records in Python? Compare sorting vs hash set trade-offs.",
    expectedAnswer: "Hash set (`seen = set()`) gives O(n) average time and preserves order easily, but holds all unique keys in RAM. Sorting takes O(n log n) time, can run externally on disk when RAM is bounded (external merge sort), and outputs grouped keys ready for streaming dedup.",
    explanation: "In distributed systems (Spark), deduplication often uses sort/hash partitioning so no single node needs all keys in memory.",
    codeExample: `# Hash set O(n) time, O(u) memory
seen = set()
deduped = [x for x in ids if not (x in seen or seen.add(x))]`,
    followUps: ["What if only approximate distinct counting is needed? (HyperLogLog!)"],
    commonMistakes: ["Using `if x not in result_list:` which is O(n^2)"],
    seniorSignals: ["Contrasts O(n) RAM vs external sort", "Mentions Bloom filters or HyperLogLog for approximate scale"],
    rubricKeywords: ["o(n)", "o(n log n)", "memory", "external", "hash", "set", "sort"],
    xpReward: 160,
  },
  {
    slug: "pyspark-broadcast-join",
    category: "PySpark",
    difficulty: "Senior (4+ yr)",
    modes: ["technical", "experienced"],
    question: "When should you use a BroadcastHashJoin in PySpark, and what can go wrong if you broadcast too large a table?",
    expectedAnswer: "Use `broadcast(small_df)` when joining a huge fact table with a small dimension table (typically < 10MB default, tunable up to ~100MB depending on driver/executor RAM) to avoid shuffling the huge table. If the broadcasted table is too large, it causes driver/executor OOM kills or broadcast timeouts.",
    explanation: "The driver collects the entire small table into memory first before distributing it to every executor.",
    codeExample: `from pyspark.sql import functions as F
result = fact_orders.join(F.broadcast(dim_countries), "country_code", "left")`,
    followUps: ["What join strategy does Spark fall back to?", "How do stale stats trick Catalyst?"],
    commonMistakes: ["Saying broadcast avoids ALL memory usage on the driver"],
    seniorSignals: ["Mentions driver collect step, shuffle elimination, OOM risk, `autoBroadcastJoinThreshold`"],
    rubricKeywords: ["shuffle", "driver", "executor", "oom", "small", "threshold", "fact", "dimension"],
    xpReward: 180,
  },
  {
    slug: "incremental-watermark",
    category: "System Design Scenarios",
    difficulty: "Senior (4+ yr)",
    modes: ["experienced", "technical"],
    question: "Design an incremental ETL pipeline replacing a slow daily full-refresh load. How do you avoid missing late-arriving records?",
    expectedAnswer: "Track a high-watermark (`max(updated_at)` or CDC offset) persisted in a metadata table. On each run, extract `[watermark - lookback_window, batch_end]` to catch late arrivals, merge/upsert into target using primary key + `updated_at` guard (never overwrite newer data with older data), and advance the watermark only after the transaction commits.",
    explanation: "Lookback windows + idempotent upserts prevent both silent missed records and duplicate rows during replays.",
    codeExample: `# SQL extraction window
# WHERE updated_at >= :last_watermark - INTERVAL '2 hours'
#   AND updated_at <  :batch_end`,
    followUps: ["How do you detect hard deletes in the source table? (CDC / tombstones / soft deletes)"],
    commonMistakes: ["Advancing the watermark before the DB load commits", "Ignoring hard deletes and late arrivals"],
    seniorSignals: ["Lookback buffer, commit-then-advance watermark, soft/hard delete CDC awareness"],
    rubricKeywords: ["watermark", "lookback", "late", "upsert", "commit", "delete", "cdc", "idempotent"],
    xpReward: 200,
  },
  {
    slug: "python-memory-slots",
    category: "Performance Optimization",
    difficulty: "Intermediate",
    modes: ["technical"],
    question: "Why does a normal Python class instance use more memory than expected, and how do `__slots__` or `@dataclass(slots=True)` help?",
    expectedAnswer: "Every standard instance stores its attributes inside a dynamic `__dict__` hash map, adding significant per-object memory overhead. Defining `__slots__` replaces `__dict__` with fixed C-struct attribute pointers, dramatically cutting RAM for millions of small record objects.",
    explanation: "Combining `frozen=True, slots=True` on dataclasses gives lightweight, immutable, hashable schema objects.",
    codeExample: `from dataclasses import dataclass

@dataclass(frozen=True, slots=True)
class Event:
    id: str
    amount: float`,
    followUps: ["What trade-off does `__slots__` introduce? (Can't add arbitrary dynamic attributes)"],
    commonMistakes: ["Assuming Python stores attributes like a C struct by default"],
    seniorSignals: ["Explains `__dict__` overhead, `slots=True`, and mentions columnar arrays/Pandas when scaling further"],
    rubricKeywords: ["__dict__", "slots", "memory", "overhead", "attribute", "dataclass"],
    xpReward: 150,
  },
  {
    slug: "pytest-etl-strategy",
    category: "Production Debugging",
    difficulty: "Intermediate",
    modes: ["technical", "experienced"],
    question: "How do you test a Python ETL pipeline reliably in CI without hitting production APIs or databases?",
    expectedAnswer: "Separate pure transformation functions from I/O. Unit test transforms with `pytest` and `@pytest.mark.parametrize` covering edge cases (nulls, duplicates, malformed rows). Mock external HTTP clients via `monkeypatch`/`unittest.mock`, use `tmp_path` fixtures for files, and run integration tests against ephemeral SQLite or Testcontainers Postgres.",
    explanation: "Fast, deterministic CI tests catch schema regressions before deployment without flaking on network hiccups.",
    codeExample: `def test_clean_amount(tmp_path):
    p = tmp_path / "in.csv"
    p.write_text("id,amt\\n1,10\\n2,-5\\n")
    valid, bad = process_csv(p)
    assert len(valid) == 1 and len(bad) == 1`,
    followUps: ["How do you test retry backoff without sleeping for 60 seconds in CI?"],
    commonMistakes: ["Testing against live prod DBs or only writing manual print checks"],
    seniorSignals: ["Pure function separation, `parametrize`, `tmp_path`, mocking `time.sleep`, contract tests"],
    rubricKeywords: ["pytest", "mock", "parametrize", "tmp_path", "pure", "integration", "deterministic"],
    xpReward: 160,
  },
  {
    slug: "sql-injection-python",
    category: "Python for Data Engineering",
    difficulty: "Beginner",
    modes: ["quick", "technical"],
    question: "Why is building SQL queries with f-strings dangerous in Python, and what should you do instead?",
    expectedAnswer: "String interpolation with untrusted values enables SQL injection and breaks on quotes/types. Always use parameterized queries (`cursor.execute('SELECT ... WHERE id = %s', (user_id,))`), allowing the DB driver to bind values safely and reuse query plans.",
    explanation: "Parameterization also handles proper escaping for dates, numbers, and NULLs automatically.",
    codeExample: `# SAFE: parameterized query
cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
# UNSAFE: f"SELECT * FROM users WHERE email = '{email}'"`,
    followUps: ["Can you parameterize a table name? How do you safely handle dynamic column/table names? (Strict allowlist!)"],
    commonMistakes: ["Trying to strip quotes manually instead of binding parameters"],
    seniorSignals: ["Mentions allowlists for identifiers + bound params for values + plan caching"],
    rubricKeywords: ["injection", "parameter", "bind", "escape", "allowlist"],
    xpReward: 130,
  },
];

export const INTERVIEW_CATEGORIES = Array.from(
  new Set(INTERVIEW_QUESTIONS.map((q) => q.category))
);

export function getInterviewQuestionBySlug(slug: string): InterviewQuestion | undefined {
  return INTERVIEW_QUESTIONS.find((q) => q.slug === slug);
}
