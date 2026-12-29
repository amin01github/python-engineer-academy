import { ProjectDef } from "@/lib/types";

function makeProject(p: ProjectDef): ProjectDef {
  return p;
}

export const PROJECTS: ProjectDef[] = [
  makeProject({
    slug: "student-record-management",
    tier: "Beginner",
    title: "Student Record Management System",
    xpReward: 400,
    estimatedHours: 4,
    businessReq: "A university admissions office needs a clean Python service to store, update, search, and summarize student grades without spreadsheet corruption.",
    techReq: ["Unique student ID validation", "GPA bounds 0.0–4.0", "JSON export readiness", "Zero crashes on missing lookups"],
    architecture: "CLI/API Input → RecordValidator → StudentStore (dict index) → SummaryReporter",
    folderStructure: `student_manager/\n  ├── models.py\n  ├── store.py\n  ├── validator.py\n  └── test_store.py`,
    tasks: ["Create StudentStore class supporting add/get/delete", "Validate GPA bounds 0.0–4.0", "Compute cohort average GPA safely", "Filter honor roll (GPA >= 3.5)"],
    starterFiles: {},
    starterCode: `class StudentStore:
    def __init__(self):
        self.records = {}

    def add(self, student_id: str, name: str, gpa: float) -> None:
        # TODO: Validate 0.0 <= gpa <= 4.0 and store
        pass

    def avg_gpa(self) -> float:
        # TODO: Return rounded average or 0.0 if empty
        pass
`,
    testHarness: `
s = StudentStore()
s.add("s1", "Ada", 3.9)
s.add("s2", "Alan", 3.7)
__pea_results__.append({"name": "cohort_avg", "passed": s.avg_gpa() == 3.8, "expected": "3.8", "actual": repr(s.avg_gpa())})
bad = False
try: s.add("s3", "Bad", 5.0)
except ValueError: bad = True
__pea_results__.append({"name": "rejects_invalid_gpa", "passed": bad, "expected": "ValueError", "actual": "ValueError" if bad else "no error"})
`,
    debugScenario: {
      symptom: "Calling `avg_gpa()` on a brand-new empty store throws `ZeroDivisionError`.",
      brokenCode: `return sum(r['gpa'] for r in self.records.values()) / len(self.records)`,
      rootCause: "Missing empty-collection guard (`if not self.records: return 0.0`).",
    },
    documentation: "Design a pure domain store first, decouple I/O, and enforce invariants at write boundaries so downstream queries can trust the data.",
    interviewQuestions: ["Why store students in a dict keyed by ID instead of a list?", "How would you persist this safely to PostgreSQL?"],
    solutionCode: `class StudentStore:
    def __init__(self):
        self.records = {}

    def add(self, student_id: str, name: str, gpa: float) -> None:
        if not student_id or not (0.0 <= gpa <= 4.0):
            raise ValueError("Invalid student record")
        self.records[student_id] = {"id": student_id, "name": name, "gpa": float(gpa)}

    def avg_gpa(self) -> float:
        if not self.records:
            return 0.0
        return round(sum(r["gpa"] for r in self.records.values()) / len(self.records), 2)
`,
  }),
  makeProject({
    slug: "expense-data-processor",
    tier: "Beginner",
    title: "Expense Data Processor",
    xpReward: 420,
    estimatedHours: 4,
    businessReq: "Finance receives monthly employee expense exports and needs automated category totals, anomaly alerts (>$500), and tax-deductible subtotals.",
    techReq: ["Aggregate by category", "Flag receipts > threshold", "Handle negative refunds cleanly"],
    architecture: "Raw Expenses → Cleaner → Aggregator → AnomalyFlagger → FinanceSummary",
    folderStructure: `expense_processor/\n  ├── ingest.py\n  ├── aggregate.py\n  └── tests/test_aggregate.py`,
    tasks: ["Group amounts by lowercase category", "Flag expenses exceeding threshold", "Round monetary outputs to 2 decimals"],
    starterFiles: {},
    starterCode: `def summarize_expenses(expenses: list[dict], alert_threshold: float = 500.0) -> dict:
    # Return {"by_category": {...}, "flagged": [...]}
    pass
`,
    testHarness: `
res = summarize_expenses([{"id":"e1","category":"Travel","amount":620},{"id":"e2","category":"travel","amount":80},{"id":"e3","category":"Meals","amount":40}])
__pea_results__.append({"name": "category_totals", "passed": res["by_category"] == {"travel": 700.0, "meals": 40.0}, "expected": "{'travel': 700.0, 'meals': 40.0}", "actual": repr(res.get("by_category"))})
__pea_results__.append({"name": "flagged_over_500", "passed": res["flagged"] == ["e1"], "expected": "['e1']", "actual": repr(res.get("flagged"))})
`,
    debugScenario: { symptom: "'Travel' and 'travel' split into two buckets.", brokenCode: "cat = e['category']", rootCause: "Missing `.strip().lower()` normalization before grouping." },
    documentation: "Always normalize grouping keys before aggregation and use `Decimal` for regulated accounting workloads.",
    interviewQuestions: ["Why can float arithmetic introduce tiny errors in money math?", "How would you handle multi-currency expenses?"],
    solutionCode: `def summarize_expenses(expenses: list[dict], alert_threshold: float = 500.0) -> dict:
    by_cat = {}
    flagged = []
    for e in expenses:
        cat = (e.get("category") or "other").strip().lower()
        amt = float(e.get("amount") or 0.0)
        by_cat[cat] = round(by_cat.get(cat, 0.0) + amt, 2)
        if amt > alert_threshold:
            flagged.append(e["id"])
    return {"by_category": by_cat, "flagged": flagged}
`,
  }),
  makeProject({
    slug: "csv-data-cleaner",
    tier: "Beginner",
    title: "CSV Data Cleaner",
    xpReward: 450,
    estimatedHours: 5,
    businessReq: "Build a reusable CSV sanitizer that trims cells, standardizes null tokens (`N/A`, `null`, `''`), drops duplicates, and produces a cleaning audit report.",
    techReq: ["Treat N/A/null/empty as None", "Deduplicate by primary key", "Emit audit metrics"],
    architecture: "Raw CSV → TokenNormalizer → Deduplicator → AuditReport",
    folderStructure: `csv_cleaner/\n  ├── cleaner.py\n  └── report.py`,
    tasks: ["Map sentinel strings to None", "Strip whitespace on all fields", "Return cleaned rows & dropped count"],
    starterFiles: {},
    starterCode: `NULL_TOKENS = {"", "na", "n/a", "null", "none"}

def clean_rows(rows: list[dict], pk: str = "id") -> dict:
    # Return {"rows": [...], "dropped": int}
    pass
`,
    testHarness: `
raw = [{"id":"1","city":" NY "},{"id":"1","city":"LA"},{"id":"2","city":"N/A"},{"id":" ","city":"SF"}]
r = clean_rows(raw)
__pea_results__.append({"name": "cleaned_and_audited", "passed": len(r["rows"]) == 2 and r["dropped"] == 2 and r["rows"][1]["city"] is None, "expected": "2 rows, 2 dropped, null city", "actual": repr(r)})
`,
    debugScenario: { symptom: "'N/A' stays as a string in SQL loads.", brokenCode: "if val == '': return None", rootCause: "Only checked empty string instead of lowercase sentinel set." },
    documentation: "Real vendor CSVs use dozens of null representations. Centralize sentinel normalization and log dropped row counts.",
    interviewQuestions: ["How do you process a 10GB CSV without loading it into RAM?"],
    solutionCode: `NULL_TOKENS = {"", "na", "n/a", "null", "none"}

def clean_rows(rows: list[dict], pk: str = "id") -> dict:
    seen = set()
    cleaned = []
    dropped = 0
    for r in rows:
        norm = {}
        for k, v in r.items():
            s = v.strip() if isinstance(v, str) else v
            norm[k] = None if isinstance(s, str) and s.lower() in NULL_TOKENS else s
        key = norm.get(pk)
        if not key or key in seen:
            dropped += 1
            continue
        seen.add(key)
        cleaned.append(norm)
    return {"rows": cleaned, "dropped": dropped}
`,
  }),
  makeProject({
    slug: "json-data-parser",
    tier: "Beginner",
    title: "JSON Data Parser",
    xpReward: 450,
    estimatedHours: 5,
    businessReq: "Create a nested JSON path extractor utility that safely navigates arbitrary dot-paths (`user.billing.city`) across heterogeneous webhook events.",
    techReq: ["Support nested dicts and list indexes", "Return caller default on missing/None", "Zero KeyError/IndexError crashes"],
    architecture: "Webhook JSON → DotPathResolver → Typed Extractor",
    folderStructure: `json_parser/\n  ├── resolver.py\n  └── tests.py`,
    tasks: ["Split dot paths", "Traverse dict keys safely", "Return default if intermediate is None or missing"],
    starterFiles: {},
    starterCode: `def get_path(obj: dict, path: str, default=None):
    # Example: get_path({"a": {"b": 3}}, "a.b") -> 3
    pass
`,
    testHarness: `
doc = {"user": {"billing": {"city": "Austin"}}, "empty": None}
__pea_results__.append({"name": "hit", "passed": get_path(doc, "user.billing.city") == "Austin", "expected": "Austin", "actual": repr(get_path(doc, "user.billing.city"))})
__pea_results__.append({"name": "miss_default", "passed": get_path(doc, "empty.billing.city", "NA") == "NA", "expected": "NA", "actual": repr(get_path(doc, "empty.billing.city", "NA"))})
`,
    debugScenario: { symptom: "Throws `AttributeError: 'NoneType' object has no attribute 'get'`.", brokenCode: "cur = cur.get(part)", rootCause: "Didn't verify `isinstance(cur, dict)` before calling `.get()`." },
    documentation: "Safe path extraction isolates schema drift inside evolving webhook payloads.",
    interviewQuestions: ["How do you detect and alert on unexpected JSON schema evolution?"],
    solutionCode: `def get_path(obj: dict, path: str, default=None):
    cur = obj
    for part in path.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return default
    return default if cur is None else cur
`,
  }),
  makeProject({
    slug: "weather-api-pipeline",
    tier: "Intermediate",
    title: "Weather API Data Pipeline",
    xpReward: 500,
    estimatedHours: 8,
    businessReq: "Ingest hourly weather readings from a paginated API client, convert Kelvin to Celsius, validate ranges (-90°C..60°C), and persist daily min/max/avg metrics.",
    techReq: ["Retry-ready fetch interface", "Unit conversion & bounds check", "Daily summary aggregation"],
    architecture: "Mock/Live API Client → SchemaValidator → TempConverter → DailyAggregator → Store",
    folderStructure: `weather_pipeline/\n  ├── client.py\n  ├── transform.py\n  └── load.py`,
    tasks: ["Convert Kelvin to Celsius accurately", "Filter impossible sensor spikes", "Compute daily avg/min/max per city"],
    starterFiles: {},
    starterCode: `def build_weather_summary(readings: list[dict]) -> dict[str, dict]:
    # Input: [{"city": "NYC", "temp_k": 293.15}]
    # Return: {"NYC": {"avg_c": 20.0, "count": 1}}
    pass
`,
    testHarness: `
r = build_weather_summary([{"city":"NYC","temp_k":293.15},{"city":"NYC","temp_k":295.15},{"city":"NYC","temp_k":999.0}])
__pea_results__.append({"name": "kelvin_convert_and_filter", "passed": r == {"NYC": {"avg_c": 21.0, "count": 2}}, "expected": "{'NYC': {'avg_c': 21.0, 'count': 2}}", "actual": repr(r)})
`,
    debugScenario: { symptom: "Outlier 999K sensor error skews daily average.", brokenCode: "temps.append(k - 273.15)", rootCause: "Missing physical sanity bounds check (-90 to +60 C)." },
    documentation: "Combine mockable API clients with strict physical/business range checks to catch corrupt telemetry early.",
    interviewQuestions: ["How do you handle API rate limits (429) during multi-city historical backfills?"],
    solutionCode: `def build_weather_summary(readings: list[dict]) -> dict[str, dict]:
    buckets = {}
    for r in readings:
        c = r["temp_k"] - 273.15
        if not (-90.0 <= c <= 60.0):
            continue
        buckets.setdefault(r["city"], []).append(c)
    return {city: {"avg_c": round(sum(vals)/len(vals), 2), "count": len(vals)} for city, vals in buckets.items()}
`,
  }),
  makeProject({
    slug: "sales-etl-pipeline",
    tier: "Intermediate",
    title: "Sales ETL Pipeline",
    xpReward: 500,
    estimatedHours: 10,
    businessReq: "Build a modular star-schema Sales ETL joining raw orders with product dimensions, enforcing idempotent SQLite loading, and publishing KPI rollups.",
    techReq: ["Extract/Transform/Load separation", "Idempotent UPSERT", "Dimension enrichment"],
    architecture: "Raw Orders + Product Dim → StarTransformer → SQLite Warehouse (fact_sales)",
    folderStructure: `sales_etl/\n  ├── extract.py\n  ├── transform.py\n  ├── load.py\n  └── pipeline.py`,
    tasks: ["Join product price via hash map", "Compute line revenue", "Aggregate revenue by region"],
    starterFiles: {},
    starterCode: `def sales_etl(orders: list[dict], products: dict[str, float]) -> dict[str, float]:
    # Return {region: total_revenue}
    pass
`,
    testHarness: `
orders = [{"region":"us","sku":"A","qty":2},{"region":"eu","sku":"B","qty":1},{"region":"us","sku":"UNKNOWN","qty":5}]
prods = {"A": 10.5, "B": 25.0}
__pea_results__.append({"name": "star_join_rollup", "passed": sales_etl(orders, prods) == {"us": 21.0, "eu": 25.0}, "expected": "{'us': 21.0, 'eu': 25.0}", "actual": repr(sales_etl(orders, prods))})
`,
    debugScenario: { symptom: "Missing SKU crashes the whole daily batch with KeyError.", brokenCode: "price = products[o['sku']]", rootCause: "Direct indexing instead of `.get()` check with quarantine." },
    documentation: "Star-schema pipelines separate fact events from slowly-changing product dimensions for fast analytical slicing.",
    interviewQuestions: ["How do you implement SCD Type 2 for product price history?"],
    solutionCode: `def sales_etl(orders: list[dict], products: dict[str, float]) -> dict[str, float]:
    rev = {}
    for o in orders:
        price = products.get(o.get("sku"))
        if price is None:
            continue
        reg = o.get("region", "unknown")
        rev[reg] = round(rev.get(reg, 0.0) + price * float(o.get("qty", 0)), 2)
    return rev
`,
  }),
  makeProject({
    slug: "database-sync-engine",
    tier: "Intermediate",
    title: "Database Synchronization Engine",
    xpReward: 520,
    estimatedHours: 10,
    businessReq: "Compute exact CDC diff plans (`inserts`, `updates`, `deletes`) between a source snapshot and a target replica keyed by `id` with `updated_at` timestamps.",
    techReq: ["O(n + m) dict-indexed diff", "Detect insert/update/delete accurately", "Skip unchanged records"],
    architecture: "Source Snapshot + Target Replica → DiffPlanner → Atomic Apply",
    folderStructure: `db_sync/\n  ├── differ.py\n  └── applier.py`,
    tasks: ["Identify new IDs for insert", "Identify newer updated_at rows for update", "Identify removed IDs for delete"],
    starterFiles: {},
    starterCode: `def compute_sync_plan(source: list[dict], target: list[dict]) -> dict:
    # Return {"inserts": [...ids], "updates": [...ids], "deletes": [...ids]} (sorted)
    pass
`,
    testHarness: `
src = [{"id":"1","ts":2},{"id":"2","ts":1},{"id":"4","ts":1}]
tgt = [{"id":"1","ts":1},{"id":"2","ts":1},{"id":"3","ts":1}]
plan = compute_sync_plan(src, tgt)
__pea_results__.append({"name": "exact_cdc_plan", "passed": plan == {"inserts":["4"],"updates":["1"],"deletes":["3"]}, "expected": "ins=4, upd=1, del=3", "actual": repr(plan)})
`,
    debugScenario: { symptom: "Re-updates every single unchanged row on each sync run.", brokenCode: "if k in tgt_map: updates.append(k)", rootCause: "Didn't compare `updated_at` timestamps or checksums." },
    documentation: "Diff-based sync cuts target DB write load dramatically and prevents unnecessary downstream cache invalidations.",
    interviewQuestions: ["What are the pros and cons of timestamp polling vs log-based CDC (Debezium)?"],
    solutionCode: `def compute_sync_plan(source: list[dict], target: list[dict]) -> dict:
    s_map = {r["id"]: r["ts"] for r in source}
    t_map = {r["id"]: r["ts"] for r in target}
    inserts = sorted(k for k in s_map if k not in t_map)
    deletes = sorted(k for k in t_map if k not in s_map)
    updates = sorted(k for k in s_map if k in t_map and s_map[k] > t_map[k])
    return {"inserts": inserts, "updates": updates, "deletes": deletes}
`,
  }),
  makeProject({
    slug: "automated-data-validation",
    tier: "Intermediate",
    title: "Automated Data Validation System",
    xpReward: 500,
    estimatedHours: 8,
    businessReq: "Build a declarative rule-engine framework (mini Great Expectations) that evaluates expectations against a dataset and produces a pass/fail summary.",
    techReq: ["Composable rule functions", "Expectation results report", "Overall suite pass boolean"],
    architecture: "Dataset + RuleRegistry → Evaluator → QualityReport",
    folderStructure: `dq_system/\n  ├── rules.py\n  └── runner.py`,
    tasks: ["Check non-null columns", "Check unique primary key", "Return structured check report"],
    starterFiles: {},
    starterCode: `def validate_dataset(rows: list[dict], pk: str, required: list[str]) -> dict:
    # Return {"passed": bool, "checks": {"unique_pk": bool, "no_nulls": bool}}
    pass
`,
    testHarness: `
ok_r = validate_dataset([{"id":1,"email":"a@b"},{"id":2,"email":"c@d"}], "id", ["email"])
bad_r = validate_dataset([{"id":1,"email":None},{"id":1,"email":"c@d"}], "id", ["email"])
__pea_results__.append({"name": "passes_clean", "passed": ok_r["passed"] is True, "expected": "True", "actual": repr(ok_r)})
__pea_results__.append({"name": "catches_both_failures", "passed": bad_r["passed"] is False and bad_r["checks"]["unique_pk"] is False and bad_r["checks"]["no_nulls"] is False, "expected": "both False", "actual": repr(bad_r)})
`,
    debugScenario: { symptom: "Duplicate check silently passes because it compares `len(rows) == len(rows)`.", brokenCode: "unique_pk = True", rootCause: "Need `len(seen) == len(rows)` across primary keys." },
    documentation: "Declarative expectations document implicit data assumptions as executable contracts enforced in CI/production.",
    interviewQuestions: ["Where in a medallion architecture (Bronze/Silver/Gold) do hard-fail gates belong?"],
    solutionCode: `def validate_dataset(rows: list[dict], pk: str, required: list[str]) -> dict:
    pks = [r.get(pk) for r in rows]
    unique_pk = len(set(pks)) == len(rows) and all(k is not None for k in pks)
    no_nulls = all(r.get(col) is not None for r in rows for col in required)
    return {"passed": unique_pk and no_nulls, "checks": {"unique_pk": unique_pk, "no_nulls": no_nulls}}
`,
  }),
  makeProject({
    slug: "large-scale-log-processing",
    tier: "Advanced",
    title: "Large-Scale Log Processing Pipeline",
    xpReward: 600,
    estimatedHours: 14,
    businessReq: "Stream high-volume web access logs lazily, extract status codes and endpoints, and compute top-N error endpoints with bounded memory.",
    techReq: ["Streaming generator input", "Regex/token extraction", "O(unique_endpoints) memory"],
    architecture: "LogStream → ParserGen → StatusFilter → TopN Counter",
    folderStructure: `log_pipeline/\n  ├── stream.py\n  ├── parser.py\n  └── metrics.py`,
    tasks: ["Count HTTP 5xx errors per endpoint", "Ignore healthy 2xx/3xx requests", "Return top N sorted descending"],
    starterFiles: {},
    starterCode: `def top_error_endpoints(lines, top_n: int = 2) -> list[tuple[str, int]]:
    # Format: "POST /checkout 500"
    pass
`,
    testHarness: `
logs = ["GET /home 200", "POST /pay 500", "POST /pay 502", "GET /search 500", "GET /health 200"]
res = top_error_endpoints(iter(logs), top_n=2)
__pea_results__.append({"name": "top_5xx", "passed": res == [("/pay", 2), ("/search", 1)], "expected": "[('/pay', 2), ('/search', 1)]", "actual": repr(res)})
`,
    debugScenario: { symptom: "Consuming an iterator twice loses half the counts.", brokenCode: "total = len(list(lines))", rootCause: "Materializing a stream defeats O(1) memory; count in one pass." },
    documentation: "Combine generators + `Counter` to process gigabytes of telemetry inside minimal container memory.",
    interviewQuestions: ["How would you scale this across 100GB/hour of logs using Kafka + Spark/Flink?"],
    solutionCode: `from collections import Counter

def top_error_endpoints(lines, top_n: int = 2) -> list[tuple[str, int]]:
    counts = Counter()
    for line in lines:
        parts = line.strip().split()
        if len(parts) == 3 and parts[2].isdigit() and int(parts[2]) >= 500:
            counts[parts[1]] += 1
    return counts.most_common(top_n)
`,
  }),
  makeProject({
    slug: "incremental-etl-pipeline",
    tier: "Advanced",
    title: "Incremental Watermark ETL Pipeline",
    xpReward: 650,
    estimatedHours: 16,
    businessReq: "Build a lookback-window incremental extractor that catches late-arriving rows safely without duplicating records or advancing watermarks before commit.",
    techReq: ["Watermark minus lookback buffer", "Commit-then-advance semantics", "Return new watermark & filtered rows"],
    architecture: "WatermarkStore → WindowExtractor → UpsertLoader → WatermarkCommit",
    folderStructure: `incremental_etl/\n  ├── watermark.py\n  ├── extract.py\n  └── runner.py`,
    tasks: ["Extract records with `updated_at >= watermark - lookback`", "Advance watermark strictly to `max(updated_at)` of extracted rows", "Keep previous watermark when batch is empty"],
    starterFiles: {},
    starterCode: `def incremental_slice(events: list[dict], watermark: int, lookback: int = 5) -> dict:
    # Return {"rows": [...], "new_watermark": int}
    pass
`,
    testHarness: `
evs = [{"id":"1","updated_at":10},{"id":"2","updated_at":17},{"id":"3","updated_at":25}]
out = incremental_slice(evs, watermark=20, lookback=5)
__pea_results__.append({"name": "lookback_and_advance", "passed": [r["id"] for r in out["rows"]] == ["2","3"] and out["new_watermark"] == 25, "expected": "ids=[2,3], wm=25", "actual": repr(out)})
empty = incremental_slice([], watermark=20, lookback=5)
__pea_results__.append({"name": "empty_keeps_wm", "passed": empty["new_watermark"] == 20, "expected": "20", "actual": repr(empty)})
`,
    debugScenario: { symptom: "Late-arriving rows from 2 minutes before last run are permanently skipped.", brokenCode: "if e['updated_at'] > watermark:", rootCause: "No lookback overlap window to capture delayed commits." },
    documentation: "Lookback windows + idempotent upserts are the gold standard for reliable incremental data pipelines.",
    interviewQuestions: ["How do you handle hard deletes in an incremental watermark pipeline?"],
    solutionCode: `def incremental_slice(events: list[dict], watermark: int, lookback: int = 5) -> dict:
    floor_ts = watermark - lookback
    rows = [e for e in events if e["updated_at"] >= floor_ts]
    new_wm = max((e["updated_at"] for e in rows), default=watermark)
    return {"rows": rows, "new_watermark": max(watermark, new_wm)}
`,
  }),
  makeProject({
    slug: "fault-tolerant-pipeline",
    tier: "Advanced",
    title: "Fault-Tolerant Pipeline Framework",
    xpReward: 650,
    estimatedHours: 16,
    businessReq: "Design a composable ETL orchestrator executing ordered stages with per-stage timing, exception capture, structured run manifest, and partial-failure reporting.",
    techReq: ["Composable stage list", "Stop downstream on fatal failure", "Structured run status manifest"],
    architecture: "StageList → Orchestrator → RunManifest (metrics + status)",
    folderStructure: `fault_tolerant/\n  ├── orchestrator.py\n  ├── stages.py\n  └── telemetry.py`,
    tasks: ["Execute stages sequentially passing state", "Record completed stages", "Halt and record failed stage name/error"],
    starterFiles: {},
    starterCode: `def run_stages(stages: list[tuple[str, object]], initial_data):
    # Return {"status": "success"|"failed", "completed": [...], "data": ..., "error": str|None}
    pass
`,
    testHarness: `
ok = run_stages([("extract", lambda x: x + [1]), ("double", lambda x: [i*2 for i in x])], [2])
__pea_results__.append({"name": "happy_path", "passed": ok["status"] == "success" and ok["data"] == [4, 2], "expected": "success, [4, 2]", "actual": repr(ok)})
def boom(_): raise RuntimeError("db down")
bad = run_stages([("extract", lambda x: x), ("load", boom), ("notify", lambda x: x)], [])
__pea_results__.append({"name": "stops_on_failure", "passed": bad["status"] == "failed" and bad["completed"] == ["extract"], "expected": "failed after extract", "actual": repr(bad)})
`,
    debugScenario: { symptom: "Notification stage sends 'SUCCESS' even after the load stage crashed.", brokenCode: "except Exception: pass", rootCause: "Swallowed stage exception instead of halting downstream stages." },
    documentation: "Structured run manifests make incident triage and automated retries straightforward in Airflow/Prefect/ADF.",
    interviewQuestions: ["How would you design automatic stage checkpointing for resuming failed runs?"],
    solutionCode: `def run_stages(stages: list[tuple[str, object]], initial_data):
    completed = []
    data = initial_data
    for name, fn in stages:
        try:
            data = fn(data)
            completed.append(name)
        except Exception as exc:
            return {"status": "failed", "completed": completed, "data": None, "error": f"{name}: {exc}"}
    return {"status": "success", "completed": completed, "data": data, "error": None}
`,
  }),
  makeProject({
    slug: "pyspark-transformation-pipeline",
    tier: "Advanced",
    title: "PySpark Data Transformation Pipeline",
    xpReward: 700,
    estimatedHours: 18,
    businessReq: "Build the core logic of a Medallion PySpark transformation (Bronze raw orders → Silver cleansed/deduped → Gold daily regional revenue KPIs) ready for Azure Databricks.",
    techReq: ["Broadcast-safe dimension enrichment", "Window-style dedup", "Partitioned Gold aggregate"],
    architecture: "ADLS Bronze → Silver (Dedup + Clean) → Gold (Region/Date Aggregate) → Synapse/Snowflake",
    folderStructure: `pyspark_medallion/\n  ├── bronze_to_silver.py\n  ├── silver_to_gold.py\n  └── jobs/daily_etl.py`,
    tasks: ["Deduplicate events by latest event_ts per id", "Filter amount > 0", "Aggregate revenue by (date, region)"],
    starterFiles: {},
    starterCode: `def medallion_gold(events: list[dict]) -> dict[tuple[str, str], float]:
    # Deduplicate by (id -> max ts), keep amount > 0, sum by (date, region)
    pass
`,
    testHarness: `
evs = [
    {"id":"1","ts":1,"date":"2026-01-01","region":"us","amount":10},
    {"id":"1","ts":2,"date":"2026-01-01","region":"us","amount":25},
    {"id":"2","ts":1,"date":"2026-01-01","region":"us","amount":15},
    {"id":"3","ts":1,"date":"2026-01-01","region":"eu","amount":-5},
]
g = medallion_gold(evs)
__pea_results__.append({"name": "gold_agg", "passed": g == {("2026-01-01","us"): 40.0}, "expected": "{('2026-01-01', 'us'): 40.0}", "actual": repr(g)})
`,
    debugScenario: { symptom: "Double-counted revenue after replay.", brokenCode: "totals[key] += e['amount']", rootCause: "Missing Silver deduplication step before Gold aggregation." },
    documentation: "Separating Bronze (immutable raw), Silver (deduped conformed), and Gold (business KPIs) makes replays and audits effortless.",
    interviewQuestions: ["Why avoid Python UDFs in PySpark Silver/Gold transforms?", "How do you prevent small-file explosion in ADLS Gen2 Delta tables?"],
    solutionCode: `def medallion_gold(events: list[dict]) -> dict[tuple[str, str], float]:
    latest = {}
    for e in events:
        eid = e["id"]
        if eid not in latest or e["ts"] > latest[eid]["ts"]:
            latest[eid] = e
    totals = {}
    for e in latest.values():
        if e["amount"] <= 0:
            continue
        k = (e["date"], e["region"])
        totals[k] = round(totals.get(k, 0.0) + float(e["amount"]), 2)
    return totals
`,
  }),
  makeProject({
    slug: "production-batch-system",
    tier: "Advanced",
    title: "Production-Ready Batch Processing System",
    xpReward: 750,
    estimatedHours: 20,
    businessReq: "Combine chunked batching, validation, dead-letter queueing, and run-metrics observability into a cohesive production-grade batch processor.",
    techReq: ["Chunked processing", "Validation + DLQ isolation", "Structured SLA metrics"],
    architecture: "BatchSource → Chunker → Validator → Sink + DLQ + MetricsEmitter",
    folderStructure: `batch_system/\n  ├── config.py\n  ├── chunker.py\n  ├── processor.py\n  └── metrics.py`,
    tasks: ["Process records in bounded chunks", "Route invalid rows to DLQ", "Return batch metrics (batches, loaded, failed, pass_rate)"],
    starterFiles: {},
    starterCode: `def execute_batch_system(records, chunk_size: int = 2) -> dict:
    # Valid iff dict has positive numeric 'amount' and truthy 'id'
    # Return {"batches": int, "loaded": int, "failed": int, "pass_rate": float}
    pass
`,
    testHarness: `
data = [{"id":"1","amount":10},{"id":"","amount":5},{"id":"2","amount":20},{"id":"3","amount":-1},{"id":"4","amount":30}]
res = execute_batch_system(iter(data), chunk_size=2)
__pea_results__.append({"name": "chunked_metrics", "passed": res == {"batches": 3, "loaded": 3, "failed": 2, "pass_rate": 60.0}, "expected": "batches=3, loaded=3, failed=2, pass_rate=60.0", "actual": repr(res)})
`,
    debugScenario: { symptom: "Final partial batch of 1 row is dropped silently.", brokenCode: "if len(chunk) == chunk_size: flush(chunk)", rootCause: "Forgot to flush the remaining partial chunk after the loop finishes." },
    documentation: "Production batch systems unify memory bounds, poison-pill isolation, and observable SLA metrics into one clean contract.",
    interviewQuestions: ["How do you tune chunk size vs database transaction lock duration?", "What metrics trigger an on-call PagerDuty alert?"],
    solutionCode: `def execute_batch_system(records, chunk_size: int = 2) -> dict:
    batches = loaded = failed = 0
    chunk = []
    def flush(items):
        nonlocal batches, loaded, failed
        batches += 1
        for r in items:
            amt = r.get("amount") if isinstance(r, dict) else None
            if isinstance(r, dict) and r.get("id") and isinstance(amt, (int, float)) and not isinstance(amt, bool) and amt > 0:
                loaded += 1
            else:
                failed += 1
    for rec in records:
        chunk.append(rec)
        if len(chunk) == chunk_size:
            flush(chunk)
            chunk = []
    if chunk:
        flush(chunk)
    total = loaded + failed
    return {"batches": batches, "loaded": loaded, "failed": failed, "pass_rate": round((loaded / total) * 100, 2) if total else 0.0}
`,
  }),
];

export function getProjectBySlug(slug: string): ProjectDef | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}
