import { DataLab } from "@/lib/types";

export const DATA_LABS: DataLab[] = [
  {
    slug: "csv-processing",
    orderIndex: 1,
    title: "Lab 1: CSV Processing & Cleansing",
    category: "Ingestion",
    difficulty: "Beginner",
    xpReward: 200,
    brief: "Load `raw_orders.csv` from the virtual workspace, strip whitespace, parse numeric amounts safely, filter invalid/negative/duplicate order IDs, and return a clean list of dicts sorted by `order_id`.",
    requirements: [
      "Read `raw_orders.csv` using Python's `csv.DictReader`.",
      "Deduplicate by `order_id` (keep first valid occurrence).",
      "Drop rows with missing `order_id`, non-numeric `amount`, or `amount <= 0`.",
      "Normalize `region` to uppercase trimmed string.",
      "Implement `process_orders(path: str = 'raw_orders.csv') -> list[dict]`.",
    ],
    starterFiles: {
      "raw_orders.csv": `order_id,region,amount
O101, us ,120.50
O102,eu,bad_num
O101,us,999.00
O103, apac ,45.00
,us,10.00
O104,eu,-12.00
O105,us,80.25`,
    },
    starterCode: `import csv

def process_orders(path: str = "raw_orders.csv") -> list[dict]:
    clean = []
    seen = set()
    # TODO: Open CSV, validate, normalize, deduplicate
    return clean

print(process_orders())
`,
    validatorHarness: `
res = process_orders("raw_orders.csv")
ids = [r.get("order_id") for r in res]
__pea_results__.append({"name": "valid_ids", "passed": ids == ["O101", "O103", "O105"], "expected": "['O101', 'O103', 'O105']", "actual": repr(ids)})
regions = [r.get("region") for r in res]
__pea_results__.append({"name": "normalized_regions", "passed": regions == ["US", "APAC", "US"], "expected": "['US', 'APAC', 'US']", "actual": repr(regions)})
amounts = [round(float(r.get("amount", 0)), 2) for r in res]
__pea_results__.append({"name": "dedup_first_amount", "passed": amounts == [120.5, 45.0, 80.25], "expected": "[120.5, 45.0, 80.25]", "actual": repr(amounts)})
`,
    solutionCode: `import csv

def process_orders(path: str = "raw_orders.csv") -> list[dict]:
    clean = []
    seen = set()
    with open(path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            oid = (row.get("order_id") or "").strip()
            if not oid or oid in seen:
                continue
            try:
                amount = float((row.get("amount") or "").strip())
            except ValueError:
                continue
            if amount <= 0:
                continue
            seen.add(oid)
            clean.append({
                "order_id": oid,
                "region": (row.get("region") or "UNKNOWN").strip().upper(),
                "amount": round(amount, 2),
            })
    return sorted(clean, key=lambda r: r["order_id"])
`,
    expectedSummary: "3 clean records: O101 (US, 120.5), O103 (APAC, 45.0), O105 (US, 80.25).",
    hints: ["Always wrap `float(...)` inside `try/except ValueError:`.", "Use `.strip().upper()` for region normalization."],
  },
  {
    slug: "json-api-processing",
    orderIndex: 2,
    title: "Lab 2: JSON API Payload Processing",
    category: "API Ingestion",
    difficulty: "Beginner",
    xpReward: 220,
    brief: "Parse `api_response.json` representing a paginated REST API payload containing nested user profiles and order events, then compute total spend per active user.",
    requirements: [
      "Read `api_response.json` with `json.load()`.",
      "Include only users where `active` is `True`.",
      "Sum `events[].amount` safely (default missing/null amount to 0).",
      "Implement `active_user_spend(path: str = 'api_response.json') -> dict[str, float]`.",
    ],
    starterFiles: {
      "api_response.json": `{
  "page": 1,
  "data": [
    {"user_id": "u1", "active": true, "events": [{"amount": 20.5}, {"amount": 9.5}]},
    {"user_id": "u2", "active": false, "events": [{"amount": 100.0}]},
    {"user_id": "u3", "active": true, "events": [{"amount": null}, {"amount": 15.25}]},
    {"user_id": "u4", "active": true, "events": []}
  ]
}`,
    },
    starterCode: `import json

def active_user_spend(path: str = "api_response.json") -> dict[str, float]:
    # TODO: Load JSON and aggregate spend for active users
    pass

print(active_user_spend())
`,
    validatorHarness: `
res = active_user_spend("api_response.json")
expected = {"u1": 30.0, "u3": 15.25, "u4": 0.0}
__pea_results__.append({"name": "active_spend_map", "passed": res == expected, "expected": repr(expected), "actual": repr(res)})
`,
    solutionCode: `import json

def active_user_spend(path: str = "api_response.json") -> dict[str, float]:
    with open(path, encoding="utf-8") as f:
        payload = json.load(f)
    out = {}
    for user in payload.get("data") or []:
        if not user.get("active"):
            continue
        total = sum(float(ev.get("amount") or 0) for ev in (user.get("events") or []))
        out[user["user_id"]] = round(total, 2)
    return out
`,
    expectedSummary: "Returns {'u1': 30.0, 'u3': 15.25, 'u4': 0.0}.",
    hints: ["Check `if not user.get('active'): continue`.", "Handle `amount: null` with `ev.get('amount') or 0`."],
  },
  {
    slug: "etl-pipeline-sqlite",
    orderIndex: 3,
    title: "Lab 3: End-to-End ETL Pipeline (CSV → SQLite)",
    category: "ETL",
    difficulty: "Intermediate",
    xpReward: 260,
    brief: "Build a real Extract-Transform-Load pipeline reading `sales.csv`, normalizing currency/timestamps, and idempotently upserting rows into an in-memory SQLite table.",
    requirements: [
      "Implement `run_etl(csv_path: str = 'sales.csv') -> int` returning total rows in `fact_sales`.",
      "Running `run_etl()` twice in a row MUST remain idempotent (no duplicate rows!).",
      "Use parameterized SQL (`INSERT OR REPLACE` / `ON CONFLICT DO UPDATE`).",
      "Store `conn` or return final row count and verify total revenue helper `total_revenue(conn)`.",
    ],
    starterFiles: {
      "sales.csv": `tx_id,customer,amount
t1,Ada,150.0
t2,Linus,200.5
t3,Grace,49.5`,
    },
    starterCode: `import csv, sqlite3

def run_etl(conn: sqlite3.Connection, csv_path: str = "sales.csv") -> int:
    # TODO: Create fact_sales table, extract CSV, idempotent upsert, return count
    pass

conn = sqlite3.connect(":memory:")
print("Rows after run 1:", run_etl(conn))
print("Rows after run 2:", run_etl(conn))
`,
    validatorHarness: `
c = sqlite3.connect(":memory:")
r1 = run_etl(c, "sales.csv")
r2 = run_etl(c, "sales.csv")
rev = c.execute("SELECT ROUND(SUM(amount), 2) FROM fact_sales").fetchone()[0]
__pea_results__.append({"name": "idempotent_row_count", "passed": r1 == 3 and r2 == 3, "expected": "3 after run1 & run2", "actual": f"r1={r1}, r2={r2}"})
__pea_results__.append({"name": "revenue_sum", "passed": rev == 400.0, "expected": "400.0", "actual": repr(rev)})
`,
    solutionCode: `import csv, sqlite3

def run_etl(conn: sqlite3.Connection, csv_path: str = "sales.csv") -> int:
    conn.execute("""
        CREATE TABLE IF NOT EXISTS fact_sales (
            tx_id TEXT PRIMARY KEY,
            customer TEXT NOT NULL,
            amount REAL NOT NULL
        )
    """)
    with open(csv_path, encoding="utf-8") as f:
        rows = [(r["tx_id"], r["customer"].strip(), float(r["amount"])) for r in csv.DictReader(f)]
    with conn:
        conn.executemany(
            """INSERT INTO fact_sales (tx_id, customer, amount) VALUES (?, ?, ?)
               ON CONFLICT(tx_id) DO UPDATE SET customer=excluded.customer, amount=excluded.amount""",
            rows,
        )
    return conn.execute("SELECT COUNT(*) FROM fact_sales").fetchone()[0]
`,
    expectedSummary: "Idempotent upsert yields 3 rows & $400.00 revenue even after repeated runs.",
    hints: ["Declare `tx_id TEXT PRIMARY KEY` and use `ON CONFLICT(tx_id) DO UPDATE`.", "Wrap writes in `with conn:` for atomic commit/rollback."],
  },
  {
    slug: "data-quality-gate",
    orderIndex: 4,
    title: "Lab 4: Data Quality & Quarantine Gate",
    category: "Data Quality",
    difficulty: "Intermediate",
    xpReward: 240,
    brief: "Implement a Bronze → Silver quality gate that scores batch health, separates valid records from quarantined records with structured error reasons, and enforces a circuit breaker when failure rate exceeds 20%.",
    requirements: [
      "Implement `quality_gate(rows: list[dict], max_fail_rate: float = 0.2) -> dict`.",
      "Return dict with keys: `valid`, `quarantined`, `fail_rate`, `promote` (bool).",
      "Rules: `id` non-empty, `email` contains `'@'`, `age` int (not bool) in 0..130.",
    ],
    starterFiles: {
      "sample_batch.json": `[{"id":"1","email":"a@x.com","age":30},{"id":"","email":"b@x.com","age":20},{"id":"3","email":"bad","age":25}]`,
    },
    starterCode: `def quality_gate(rows: list[dict], max_fail_rate: float = 0.2) -> dict:
    # TODO: Validate rows, compute fail_rate, set promote flag
    pass
`,
    validatorHarness: `
good_batch = [
    {"id": "1", "email": "a@x.com", "age": 30},
    {"id": "2", "email": "b@x.com", "age": 40},
    {"id": "3", "email": "c@x.com", "age": 20},
    {"id": "4", "email": "d@x.com", "age": 50},
    {"id": "5", "email": "e@x.com", "age": 25},
]
bad_batch = [{"id": "1", "email": "a@x.com", "age": 30}, {"id": "", "email": "bad", "age": -1}]
r_good = quality_gate(good_batch, 0.2)
r_bad = quality_gate(bad_batch, 0.2)
__pea_results__.append({"name": "promotes_clean_batch", "passed": r_good["promote"] is True and len(r_good["valid"]) == 5, "expected": "promote=True, 5 valid", "actual": repr(r_good)})
__pea_results__.append({"name": "blocks_bad_batch", "passed": r_bad["promote"] is False and len(r_bad["quarantined"]) == 1, "expected": "promote=False, 1 quarantined", "actual": repr(r_bad)})
`,
    solutionCode: `def quality_gate(rows: list[dict], max_fail_rate: float = 0.2) -> dict:
    valid, quarantined = [], []
    for r in rows:
        age = r.get("age")
        if not r.get("id"):
            quarantined.append({**r, "reason": "missing_id"})
        elif not isinstance(r.get("email"), str) or "@" not in r["email"]:
            quarantined.append({**r, "reason": "invalid_email"})
        elif isinstance(age, bool) or not isinstance(age, int) or not (0 <= age <= 130):
            quarantined.append({**r, "reason": "invalid_age"})
        else:
            valid.append(dict(r))
    total = len(rows)
    fail_rate = round(len(quarantined) / total, 4) if total else 0.0
    return {"valid": valid, "quarantined": quarantined, "fail_rate": fail_rate, "promote": fail_rate <= max_fail_rate}
`,
    expectedSummary: "Blocks promotion when fail_rate > max_fail_rate while isolating poisoned rows.",
    hints: ["Check `isinstance(age, bool)` before `isinstance(age, int)`."],
  },
  {
    slug: "large-data-streaming",
    orderIndex: 5,
    title: "Lab 5: Large Data Streaming with Generators",
    category: "Performance",
    difficulty: "Intermediate",
    xpReward: 250,
    brief: "Stream `events.jsonl` line by line using generators without calling `readlines()`, and compute per-level counts in O(unique_levels) RAM.",
    requirements: [
      "Implement generator `stream_events(path: str)` yielding parsed dicts.",
      "Skip blank or corrupt JSON lines safely.",
      "Implement `count_by_level(path: str = 'events.jsonl') -> dict[str, int]`.",
    ],
    starterFiles: {
      "events.jsonl": `{"level":"INFO","msg":"start"}
{"level":"ERROR","msg":"timeout"}
corrupt-json-line
{"level":"ERROR","msg":"disk full"}
{"level":"WARN","msg":"retry"}`,
    },
    starterCode: `import json

def stream_events(path: str):
    # TODO: Yield parsed dicts lazily line by line
    pass

def count_by_level(path: str = "events.jsonl") -> dict[str, int]:
    # TODO: Consume generator in single pass
    pass

print(count_by_level())
`,
    validatorHarness: `
import types
g = stream_events("events.jsonl")
__pea_results__.append({"name": "returns_generator", "passed": isinstance(g, types.GeneratorType), "expected": "generator", "actual": type(g).__name__})
res = count_by_level("events.jsonl")
__pea_results__.append({"name": "skips_corrupt_and_counts", "passed": res == {"INFO": 1, "ERROR": 2, "WARN": 1}, "expected": "{'INFO': 1, 'ERROR': 2, 'WARN': 1}", "actual": repr(res)})
`,
    solutionCode: `import json

def stream_events(path: str):
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError:
                continue

def count_by_level(path: str = "events.jsonl") -> dict[str, int]:
    counts: dict[str, int] = {}
    for ev in stream_events(path):
        lvl = ev.get("level", "UNKNOWN")
        counts[lvl] = counts.get(lvl, 0) + 1
    return counts
`,
    expectedSummary: "Lazy generator skips malformed JSON and outputs {'INFO': 1, 'ERROR': 2, 'WARN': 1}.",
    hints: ["Iterate `for line in f:` directly — never `f.readlines()`."],
  },
  {
    slug: "error-recovery-retry",
    orderIndex: 6,
    title: "Lab 6: Fault-Tolerant Error Recovery & DLQ",
    category: "Reliability",
    difficulty: "Advanced",
    xpReward: 280,
    brief: "Build a batch runner with bounded retries for transient `ConnectionError` failures and immediate dead-letter routing for fatal `ValueError` poison pills.",
    requirements: [
      "Implement `process_with_recovery(items, handler, max_retries=3) -> dict`.",
      "Retry `handler(item)` up to `max_retries` extra attempts ONLY on `ConnectionError`.",
      "Route fatal `ValueError` or exhausted items into `dlq` with `item` and `error`.",
      "Return `{'succeeded': [...], 'dlq': [...]}`.",
    ],
    starterFiles: {},
    starterCode: `def process_with_recovery(items, handler, max_retries: int = 3) -> dict:
    succeeded, dlq = [], []
    # TODO: Retry transient ConnectionError, isolate fatal ValueError
    return {"succeeded": succeeded, "dlq": dlq}
`,
    validatorHarness: `
attempts = {}
def flaky(x):
    attempts[x] = attempts.get(x, 0) + 1
    if x == "transient" and attempts[x] < 3:
        raise ConnectionError("network blip")
    if x == "always_down":
        raise ConnectionError("down")
    if x == "poison":
        raise ValueError("bad schema")
    return f"ok:{x}"

out = process_with_recovery(["good", "transient", "always_down", "poison"], flaky, max_retries=3)
__pea_results__.append({"name": "succeeded_items", "passed": out["succeeded"] == ["ok:good", "ok:transient"], "expected": "['ok:good', 'ok:transient']", "actual": repr(out["succeeded"])})
__pea_results__.append({"name": "dlq_count", "passed": len(out["dlq"]) == 2, "expected": "2 DLQ items", "actual": repr(out["dlq"])})
__pea_results__.append({"name": "no_retry_on_poison", "passed": attempts["poison"] == 1, "expected": "1 attempt", "actual": str(attempts["poison"])})
`,
    solutionCode: `def process_with_recovery(items, handler, max_retries: int = 3) -> dict:
    succeeded, dlq = [], []
    for item in items:
        for attempt in range(max_retries + 1):
            try:
                succeeded.append(handler(item))
                break
            except ConnectionError as exc:
                if attempt == max_retries:
                    dlq.append({"item": item, "error": str(exc)})
            except ValueError as exc:
                dlq.append({"item": item, "error": str(exc)})
                break
    return {"succeeded": succeeded, "dlq": dlq}
`,
    expectedSummary: "Transient errors recover; poison pills fail fast on attempt 1 into DLQ.",
    hints: ["Keep separate `except ConnectionError` and `except ValueError` blocks."],
  },
  {
    slug: "database-integration-crud",
    orderIndex: 7,
    title: "Lab 7: SQL Database CRUD & Transactions",
    category: "Databases",
    difficulty: "Intermediate",
    xpReward: 250,
    brief: "Implement safe, transactional CRUD helpers with rollback semantics on SQLite (`sqlite3`) simulating production account transfers.",
    requirements: [
      "Implement `transfer_funds(conn, src: str, dst: str, amount: float) -> bool`.",
      "Reject non-positive amounts or insufficient balance by raising `ValueError` and leaving balances unchanged.",
      "Use parameterized SQL queries inside a single transaction.",
    ],
    starterFiles: {},
    starterCode: `import sqlite3

def transfer_funds(conn: sqlite3.Connection, src: str, dst: str, amount: float) -> bool:
    # TODO: Validate amount & balance, update both atomically
    pass
`,
    validatorHarness: `
conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE accounts (id TEXT PRIMARY KEY, balance REAL NOT NULL)")
conn.executemany("INSERT INTO accounts VALUES (?, ?)", [("a", 100.0), ("b", 50.0)])
conn.commit()
ok = transfer_funds(conn, "a", "b", 40.0)
bal_a = conn.execute("SELECT balance FROM accounts WHERE id='a'").fetchone()[0]
bal_b = conn.execute("SELECT balance FROM accounts WHERE id='b'").fetchone()[0]
__pea_results__.append({"name": "atomic_transfer", "passed": ok and bal_a == 60.0 and bal_b == 90.0, "expected": "a=60, b=90", "actual": f"a={bal_a}, b={bal_b}"})
failed = False
try:
    transfer_funds(conn, "a", "b", 500.0)
except ValueError:
    failed = True
bal_a2 = conn.execute("SELECT balance FROM accounts WHERE id='a'").fetchone()[0]
__pea_results__.append({"name": "rollback_insufficient", "passed": failed and bal_a2 == 60.0, "expected": "ValueError & a=60", "actual": f"err={failed}, a={bal_a2}"})
`,
    solutionCode: `import sqlite3

def transfer_funds(conn: sqlite3.Connection, src: str, dst: str, amount: float) -> bool:
    if amount <= 0:
        raise ValueError("amount must be positive")
    try:
        conn.execute("BEGIN")
        row = conn.execute("SELECT balance FROM accounts WHERE id = ?", (src,)).fetchone()
        if not row or row[0] < amount:
            raise ValueError("insufficient funds")
        conn.execute("UPDATE accounts SET balance = balance - ? WHERE id = ?", (amount, src))
        conn.execute("UPDATE accounts SET balance = balance + ? WHERE id = ?", (amount, dst))
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
`,
    expectedSummary: "Atomic commit succeeds; insufficient funds rolls back cleanly leaving balances intact.",
    hints: ["Call `conn.rollback()` inside the `except` block before re-raising."],
  },
  {
    slug: "pyspark-engineering-sim",
    orderIndex: 8,
    title: "Lab 8: PySpark Window & Join Logic Simulator",
    category: "Big Data / PySpark",
    difficulty: "Advanced",
    xpReward: 320,
    brief: "Practice distributed PySpark DataFrame thinking (partition-by dedup with `row_number()` + broadcast dimension join) using a pure-Python Spark-like DataFrame runner executable right inside browser WASM.",
    requirements: [
      "Deduplicate `events` by `user_id` keeping the latest `event_ts` (equivalent to `row_number() OVER (PARTITION BY user_id ORDER BY event_ts DESC) == 1`).",
      "Left-join with `countries` dimension lookup (`country_code -> region`).",
      "Implement `dedup_and_enrich(events: list[dict], countries: list[dict]) -> list[dict]` sorted by `user_id`.",
    ],
    starterFiles: {},
    starterCode: `def dedup_and_enrich(events: list[dict], countries: list[dict]) -> list[dict]:
    # Equivalent PySpark plan:
    # w = Window.partitionBy("user_id").orderBy(F.col("event_ts").desc())
    # dedup = events.withColumn("rn", F.row_number().over(w)).filter("rn = 1").drop("rn")
    # return dedup.join(F.broadcast(countries), "country_code", "left")
    pass
`,
    validatorHarness: `
events = [
    {"user_id": "u1", "event_ts": 100, "country_code": "US"},
    {"user_id": "u1", "event_ts": 250, "country_code": "IN"},
    {"user_id": "u2", "event_ts": 50, "country_code": "ZZ"},
]
countries = [{"country_code": "US", "region": "NA"}, {"country_code": "IN", "region": "APAC"}]
res = dedup_and_enrich(events, countries)
expected = [
    {"user_id": "u1", "event_ts": 250, "country_code": "IN", "region": "APAC"},
    {"user_id": "u2", "event_ts": 50, "country_code": "ZZ", "region": None},
]
__pea_results__.append({"name": "window_dedup_and_left_join", "passed": res == expected, "expected": repr(expected), "actual": repr(res)})
`,
    solutionCode: `def dedup_and_enrich(events: list[dict], countries: list[dict]) -> list[dict]:
    dim = {c["country_code"]: c["region"] for c in countries}
    latest = {}
    for ev in events:
        uid = ev["user_id"]
        if uid not in latest or ev["event_ts"] > latest[uid]["event_ts"]:
            latest[uid] = ev
    out = []
    for uid in sorted(latest):
        ev = latest[uid]
        out.append({**ev, "region": dim.get(ev.get("country_code"))})
    return out
`,
    expectedSummary: "Produces latest row per user_id enriched via broadcast-style left join.",
    hints: ["Index `countries` as a dict before looping (same logic as Spark BroadcastHashJoin)."],
  },
];

export function getLabBySlug(slug: string): DataLab | undefined {
  return DATA_LABS.find((l) => l.slug === slug);
}
