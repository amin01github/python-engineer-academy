import { CodingChallenge } from "@/lib/types";

export const CODING_CHALLENGES: CodingChallenge[] = [
  {
    slug: "find-duplicate-records",
    worldSlug: "world-2-data-structures",
    title: "Find Duplicate Record IDs",
    difficulty: "Easy",
    category: "Hash Sets & ETL",
    xpReward: 100,
    prompt:
      "Write `find_duplicates(ids: list[str]) -> list[str]` that returns all record IDs appearing more than once, sorted ascending and without duplicates in the returned list. Target O(n) scan.",
    constraints: [
      "0 <= len(ids) <= 200,000",
      "Preserve deterministic sorted output",
      "Empty list returns []",
    ],
    examples: [
      {
        input: '["ord-1", "ord-2", "ord-1", "ord-3", "ord-2", "ord-1"]',
        output: '["ord-1", "ord-2"]',
        explanation: "ord-1 appears 3 times and ord-2 appears 2 times.",
      },
    ],
    starterCode: `def find_duplicates(ids: list[str]) -> list[str]:
    """Return sorted unique IDs that appear more than once."""
    # TODO: Implement in O(n) time using sets
    pass
`,
    hints: [
      "Maintain two sets: `seen` for IDs observed once and `dupes` for repeated IDs.",
      "Do NOT use `ids.count(x)` inside a loop — that is O(n^2) and stalls at scale.",
      "Sort only the final `dupes` set: `return sorted(dupes)`.",
    ],
    solutionCode: `def find_duplicates(ids: list[str]) -> list[str]:
    seen = set()
    dupes = set()
    for record_id in ids:
        if record_id in seen:
            dupes.add(record_id)
        else:
            seen.add(record_id)
    return sorted(dupes)
`,
    explanation:
      "Using two hash sets gives O(n) time and O(n) space, dramatically outperforming nested loops or `list.count()` which degrade to O(n²). Sorting only the duplicate set minimizes sort cost.",
    testHarness: `
cases = [
    ("basic", ["ord-1", "ord-2", "ord-1", "ord-3", "ord-2", "ord-1"], ["ord-1", "ord-2"]),
    ("empty", [], []),
    ("no_dupes", ["a", "b", "c"], []),
    ("all_same", ["x", "x", "x"], ["x"]),
    ("scale_check", [f"id-{i % 50}" for i in range(5000)], sorted([f"id-{i}" for i in range(50)])),
]
for name, inp, expected in cases:
    try:
        actual = find_duplicates(list(inp))
        ok = actual == expected
        __pea_results__.append({"name": name, "passed": ok, "expected": repr(expected[:5]), "actual": repr(actual[:5]) if isinstance(actual, list) else repr(actual)})
    except Exception as e:
        __pea_results__.append({"name": name, "passed": False, "expected": repr(expected[:5]), "actual": f"Error: {e}"})
`,
  },
  {
    slug: "flatten-nested-orders",
    worldSlug: "world-2-data-structures",
    title: "Flatten Nested JSON Orders",
    difficulty: "Medium",
    category: "Nested Data Structures",
    xpReward: 130,
    prompt:
      "An e-commerce API returns orders containing nested `customer` dicts and `items` lists. Write `flatten_orders(orders: list[dict]) -> list[dict]` that outputs one row per item with keys: `order_id`, `customer_name`, `sku`, `line_total` (qty * price rounded to 2 decimals). Skip items missing `sku`, and default missing `customer.name` to `'UNKNOWN'`.",
    constraints: [
      "Handle missing `customer`, missing `name`, empty `items`, or missing `items` gracefully.",
      "Do not mutate the input objects.",
    ],
    examples: [
      {
        input: '[{"id":"O1","customer":{"name":"Ada"},"items":[{"sku":"A1","qty":2,"price":9.5}]}]',
        output: '[{"order_id":"O1","customer_name":"Ada","sku":"A1","line_total":19.0}]',
        explanation: "One nested item explodes into one flat analytical row.",
      },
    ],
    starterCode: `def flatten_orders(orders: list[dict]) -> list[dict]:
    rows = []
    # TODO: Safely traverse orders -> customer -> items
    return rows
`,
    hints: [
      "Use `.get('customer') or {}` instead of `.get('customer', {})` in case the value is explicitly `None`.",
      "Skip items where `not item.get('sku')`.",
      "Compute `round(float(item.get('qty', 0)) * float(item.get('price', 0)), 2)`.",
    ],
    solutionCode: `def flatten_orders(orders: list[dict]) -> list[dict]:
    rows = []
    for order in orders:
        order_id = order.get("id")
        customer = order.get("customer") or {}
        customer_name = customer.get("name") or "UNKNOWN"
        for item in order.get("items") or []:
            sku = item.get("sku")
            if not sku:
                continue
            qty = float(item.get("qty") or 0)
            price = float(item.get("price") or 0)
            rows.append({
                "order_id": order_id,
                "customer_name": customer_name,
                "sku": sku,
                "line_total": round(qty * price, 2),
            })
    return rows
`,
    explanation:
      "API payloads routinely contain explicit JSON `null` (`None` in Python). Using `dict.get('key') or {}` guards against both missing keys and `None` values without crashing an ETL worker.",
    testHarness: `
payload = [
    {"id": "O1", "customer": {"name": "Ada"}, "items": [{"sku": "A1", "qty": 2, "price": 9.5}, {"qty": 1, "price": 5}]},
    {"id": "O2", "customer": None, "items": [{"sku": "B2", "qty": 3, "price": 1.111}]},
    {"id": "O3", "customer": {"name": "Linus"}, "items": []},
]
expected = [
    {"order_id": "O1", "customer_name": "Ada", "sku": "A1", "line_total": 19.0},
    {"order_id": "O2", "customer_name": "UNKNOWN", "sku": "B2", "line_total": 3.33},
]
try:
    actual = flatten_orders(payload)
    __pea_results__.append({"name": "mixed_nested_nulls", "passed": actual == expected, "expected": repr(expected), "actual": repr(actual)})
except Exception as e:
    __pea_results__.append({"name": "mixed_nested_nulls", "passed": False, "expected": repr(expected), "actual": f"Error: {e}"})
try:
    actual2 = flatten_orders([])
    __pea_results__.append({"name": "empty_payload", "passed": actual2 == [], "expected": "[]", "actual": repr(actual2)})
except Exception as e:
    __pea_results__.append({"name": "empty_payload", "passed": False, "expected": "[]", "actual": f"Error: {e}"})
`,
  },
  {
    slug: "deduplicate-latest-event",
    worldSlug: "world-7-data-engineering",
    title: "Deduplicate CDC Events by Latest Timestamp",
    difficulty: "Medium",
    category: "Incremental ETL",
    xpReward: 150,
    prompt:
      "Given a list of CDC event dicts `{\"id\": str, \"updated_at\": int, \"value\": str}`, write `latest_by_id(events)` returning a dict mapping each `id` to its winning event dict (highest `updated_at`). If timestamps tie, keep the event seen later in the input.",
    constraints: [
      "Events may arrive out of order.",
      "Single O(n) pass preferred.",
    ],
    examples: [
      {
        input: '[{"id":"u1","updated_at":10,"value":"old"},{"id":"u1","updated_at":25,"value":"new"}]',
        output: '{"u1":{"id":"u1","updated_at":25,"value":"new"}}',
        explanation: "Timestamp 25 supersedes 10.",
      },
    ],
    starterCode: `def latest_by_id(events: list[dict]) -> dict[str, dict]:
    # TODO: Return {id: latest_event}
    pass
`,
    hints: [
      "Store the winning event per `id` in a dictionary.",
      "Use `>=` on `updated_at` so ties prefer the later-arriving event.",
    ],
    solutionCode: `def latest_by_id(events: list[dict]) -> dict[str, dict]:
    winners: dict[str, dict] = {}
    for ev in events:
        key = ev["id"]
        if key not in winners or ev["updated_at"] >= winners[key]["updated_at"]:
            winners[key] = ev
    return winners
`,
    explanation:
      "In real CDC/Kafka pipelines, late-arriving out-of-order events are normal. Comparing event timestamps (`>=`) avoids letting stale replays overwrite fresh state.",
    testHarness: `
events = [
    {"id": "u1", "updated_at": 10, "value": "v1"},
    {"id": "u2", "updated_at": 5, "value": "a"},
    {"id": "u1", "updated_at": 25, "value": "v3"},
    {"id": "u1", "updated_at": 15, "value": "v2_late"},
    {"id": "u2", "updated_at": 5, "value": "b_tie"},
]
actual = latest_by_id(events)
expected = {"u1": {"id": "u1", "updated_at": 25, "value": "v3"}, "u2": {"id": "u2", "updated_at": 5, "value": "b_tie"}}
__pea_results__.append({"name": "out_of_order_and_tie", "passed": actual == expected, "expected": repr(expected), "actual": repr(actual)})
__pea_results__.append({"name": "empty", "passed": latest_by_id([]) == {}, "expected": "{}", "actual": repr(latest_by_id([]))})
`,
  },
  {
    slug: "sliding-window-rate-limit",
    worldSlug: "world-6-algorithms",
    title: "Rolling Window Peak Events",
    difficulty: "Medium",
    category: "Sliding Window",
    xpReward: 140,
    prompt:
      "Given sorted event timestamps (ints, seconds) and a window size `window_sec`, write `max_events_in_window(timestamps: list[int], window_sec: int) -> int` returning the maximum number of events occurring inside any inclusive interval `[t, t + window_sec]`.",
    constraints: [
      "Target O(n) using two pointers / sliding window.",
      "Empty timestamps returns 0.",
    ],
    examples: [
      {
        input: "timestamps=[1, 2, 3, 10, 11], window_sec=2",
        output: "3",
        explanation: "Events [1, 2, 3] all fit inside [1, 3].",
      },
    ],
    starterCode: `def max_events_in_window(timestamps: list[int], window_sec: int) -> int:
    # TODO: Use sliding window with left & right pointers
    pass
`,
    hints: [
      "Expand `right` over each index; advance `left` while `timestamps[right] - timestamps[left] > window_sec`.",
      "Track `best = max(best, right - left + 1)`.",
    ],
    solutionCode: `def max_events_in_window(timestamps: list[int], window_sec: int) -> int:
    if not timestamps:
        return 0
    left = 0
    best = 0
    for right in range(len(timestamps)):
        while timestamps[right] - timestamps[left] > window_sec:
            left += 1
        best = max(best, right - left + 1)
    return best
`,
    explanation:
      "Sliding windows compute rolling counts, API burst metrics, and SLA alerts in strict O(n) time because both `left` and `right` only move forward.",
    testHarness: `
cases = [
    ("basic", [1, 2, 3, 10, 11], 2, 3),
    ("empty", [], 5, 0),
    ("single", [42], 0, 1),
    ("burst", [1, 1, 1, 2, 5, 6, 7, 8, 9], 3, 4),
]
for name, ts, w, exp in cases:
    act = max_events_in_window(ts, w)
    __pea_results__.append({"name": name, "passed": act == exp, "expected": str(exp), "actual": str(act)})
`,
  },
  {
    slug: "generator-chunk-reader",
    worldSlug: "world-3-functions",
    title: "Streaming Batch Chunker Generator",
    difficulty: "Easy",
    category: "Generators & Memory",
    xpReward: 100,
    prompt:
      "Write a generator function `chunked(iterable, size: int)` that lazily yields lists of at most `size` items without converting the whole input into a list. Raise `ValueError` if `size <= 0`.",
    constraints: [
      "Must be a generator (yields lazily).",
      "Works on single-pass iterators/generators.",
    ],
    examples: [
      {
        input: "list(chunked(range(5), 2))",
        output: "[[0, 1], [2, 3], [4]]",
        explanation: "Final partial batch is still yielded.",
      },
    ],
    starterCode: `def chunked(iterable, size: int):
    """Lazily yield batches of up to \`size\` items."""
    # TODO: Validate size, yield batches lazily
    pass
`,
    hints: [
      "Check `if size <= 0: raise ValueError('size must be positive')` right away — note: validate eagerly or yield cleanly.",
      "Accumulate into a `batch = []`, yield and reset `batch = []` whenever `len(batch) == size`, and flush leftover `batch` after loop.",
    ],
    solutionCode: `def chunked(iterable, size: int):
    if size <= 0:
        raise ValueError("size must be positive")
    batch = []
    for item in iterable:
        batch.append(item)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch
`,
    explanation:
      "Batching streams into fixed-size chunks lets you perform bulk DB inserts (e.g. 5,000 rows per batch) while keeping memory bounded to O(batch_size) instead of O(total_rows).",
    testHarness: `
import types
gen = chunked((x for x in range(5)), 2)
__pea_results__.append({"name": "is_generator", "passed": isinstance(gen, types.GeneratorType), "expected": "generator", "actual": type(gen).__name__})
res = list(gen)
__pea_results__.append({"name": "batches_of_2", "passed": res == [[0, 1], [2, 3], [4]], "expected": "[[0, 1], [2, 3], [4]]", "actual": repr(res)})
__pea_results__.append({"name": "empty", "passed": list(chunked([], 3)) == [], "expected": "[]", "actual": repr(list(chunked([], 3)))})
bad_ok = False
try:
    list(chunked([1, 2], 0))
except ValueError:
    bad_ok = True
__pea_results__.append({"name": "reject_zero_size", "passed": bad_ok, "expected": "ValueError", "actual": "ValueError" if bad_ok else "no error"})
`,
  },
  {
    slug: "topological-dag-order",
    worldSlug: "world-6-algorithms",
    title: "ETL DAG Execution Order (Topological Sort)",
    difficulty: "Hard",
    category: "Graphs & Orchestration",
    xpReward: 200,
    prompt:
      "Given `tasks: list[str]` and `deps: list[tuple[str, str]]` where `(upstream, downstream)` means `upstream` must run before `downstream`, write `dag_execution_order(tasks, deps) -> list[str]` returning a valid execution order (break ties lexicographically with a min-heap for determinism). Raise `ValueError('cycle detected')` if a cycle exists.",
    constraints: [
      "Must detect cycles cleanly (like Airflow / dbt).",
      "Break ties alphabetically using `heapq`.",
    ],
    examples: [
      {
        input: 'tasks=["extract","transform","load"], deps=[("extract","transform"),("transform","load")]',
        output: '["extract","transform","load"]',
        explanation: "Each task executes only after its upstream finishes.",
      },
    ],
    starterCode: `import heapq

def dag_execution_order(tasks: list[str], deps: list[tuple[str, str]]) -> list[str]:
    # TODO: Implement Kahn's algorithm with heapq
    pass
`,
    hints: [
      "Build adjacency list `adj[u].append(v)` and `indegree[v] += 1`.",
      "Push all tasks with `indegree == 0` into a min-heap.",
      "After popping all ready nodes, if `len(order) != len(tasks)`, raise `ValueError('cycle detected')`.",
    ],
    solutionCode: `import heapq

def dag_execution_order(tasks: list[str], deps: list[tuple[str, str]]) -> list[str]:
    adj: dict[str, list[str]] = {t: [] for t in tasks}
    indegree: dict[str, int] = {t: 0 for t in tasks}
    for u, v in deps:
        adj[u].append(v)
        indegree[v] += 1

    ready = [t for t in tasks if indegree[t] == 0]
    heapq.heapify(ready)
    order: list[str] = []

    while ready:
        node = heapq.heappop(ready)
        order.append(node)
        for nxt in adj[node]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                heapq.heappush(ready, nxt)

    if len(order) != len(tasks):
        raise ValueError("cycle detected")
    return order
`,
    explanation:
      "Kahn's algorithm is literally how orchestrators like Airflow, Dagster, and dbt validate DAGs and schedule task dependencies without deadlocks.",
    testHarness: `
r1 = dag_execution_order(["load", "extract", "transform"], [("extract", "transform"), ("transform", "load")])
__pea_results__.append({"name": "linear_dag", "passed": r1 == ["extract", "transform", "load"], "expected": "['extract', 'transform', 'load']", "actual": repr(r1)})
r2 = dag_execution_order(["c", "b", "a", "d"], [("a", "d"), ("b", "d")])
__pea_results__.append({"name": "deterministic_heap_tiebreak", "passed": r2 == ["a", "b", "c", "d"], "expected": "['a', 'b', 'c', 'd']", "actual": repr(r2)})
cycle_caught = False
try:
    dag_execution_order(["a", "b"], [("a", "b"), ("b", "a")])
except ValueError:
    cycle_caught = True
__pea_results__.append({"name": "cycle_detection", "passed": cycle_caught, "expected": "ValueError", "actual": "ValueError" if cycle_caught else "missed cycle"})
`,
  },
  {
    slug: "two-sum-reconciliation",
    worldSlug: "world-6-algorithms",
    title: "Transaction Reconciliation Pair (Two Sum)",
    difficulty: "Easy",
    category: "Hash Maps",
    xpReward: 100,
    prompt:
      "Write `find_pair_indices(amounts: list[int], target: int) -> tuple[int, int] | None` returning the first pair of distinct indices `(i, j)` with `i < j` whose values sum to `target`, or `None` if no pair exists.",
    constraints: ["O(n) time using a hash map.", "Do not reuse the same index twice."],
    examples: [
      { input: "amounts=[25, 10, 40, 15], target=50", output: "(1, 2)", explanation: "10 + 40 = 50." },
    ],
    starterCode: `def find_pair_indices(amounts: list[int], target: int):
    # TODO: O(n) single-pass lookup map
    pass
`,
    hints: ["Keep `seen = {}` mapping `amount -> index`.", "Check `complement = target - val` before inserting `val`."],
    solutionCode: `def find_pair_indices(amounts: list[int], target: int):
    seen: dict[int, int] = {}
    for i, val in enumerate(amounts):
        need = target - val
        if need in seen:
            return (seen[need], i)
        seen[val] = i
    return None
`,
    explanation: "Classic hash-map complement lookup cuts quadratic pairwise comparison down to O(n).",
    testHarness: `
__pea_results__.append({"name": "found", "passed": find_pair_indices([25, 10, 40, 15], 50) == (1, 2), "expected": "(1, 2)", "actual": repr(find_pair_indices([25, 10, 40, 15], 50))})
__pea_results__.append({"name": "duplicate_values", "passed": find_pair_indices([5, 5], 10) == (0, 1), "expected": "(0, 1)", "actual": repr(find_pair_indices([5, 5], 10))})
__pea_results__.append({"name": "missing", "passed": find_pair_indices([1, 2, 3], 100) is None, "expected": "None", "actual": repr(find_pair_indices([1, 2, 3], 100))})
`,
  },
  {
    slug: "retry-decorator-backoff",
    worldSlug: "world-3-functions",
    title: "Resilient Retry Decorator",
    difficulty: "Medium",
    category: "Decorators & Reliability",
    xpReward: 150,
    prompt:
      "Write a decorator factory `retry(max_attempts: int = 3, retry_on=(Exception,))` that retries a decorated function up to `max_attempts` total tries when an exception in `retry_on` is raised. Preserve function metadata with `@functools.wraps`. Re-raise the final exception if all attempts fail.",
    constraints: ["Do not swallow non-matching exception types.", "Preserve `__name__`."],
    examples: [
      { input: "@retry(max_attempts=3) on function failing twice then returning 'ok'", output: "'ok'", explanation: "Succeeds on attempt 3." },
    ],
    starterCode: `from functools import wraps

def retry(max_attempts: int = 3, retry_on=(Exception,)):
    # TODO: Build parameterized decorator
    pass
`,
    hints: [
      "Structure is 3 nested functions: `retry(...)` -> `decorator(fn)` -> `@wraps(fn) def wrapper(*args, **kwargs)`.",
      "Loop `for attempt in range(1, max_attempts + 1):` and re-raise when `attempt == max_attempts`.",
    ],
    solutionCode: `from functools import wraps

def retry(max_attempts: int = 3, retry_on=(Exception,)):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            for attempt in range(1, max_attempts + 1):
                try:
                    return fn(*args, **kwargs)
                except retry_on:
                    if attempt == max_attempts:
                        raise
        return wrapper
    return decorator
`,
    explanation:
      "Parameterized decorators encapsulate cross-cutting pipeline concerns (retry, timing, structured logging) without cluttering business transformation logic.",
    testHarness: `
state = {"n": 0}
@retry(max_attempts=3, retry_on=(ConnectionError,))
def flaky_call():
    state["n"] += 1
    if state["n"] < 3:
        raise ConnectionError("boom")
    return "recovered"

__pea_results__.append({"name": "succeeds_on_3rd", "passed": flaky_call() == "recovered" and state["n"] == 3, "expected": "'recovered' (3 tries)", "actual": f"{state['n']} tries"})
__pea_results__.append({"name": "preserves_name", "passed": flaky_call.__name__ == "flaky_call", "expected": "flaky_call", "actual": flaky_call.__name__})

@retry(max_attempts=3, retry_on=(ConnectionError,))
def bad_input():
    raise ValueError("fatal")

wrong_ok = False
try:
    bad_input()
except ValueError:
    wrong_ok = True
__pea_results__.append({"name": "no_retry_fatal_error", "passed": wrong_ok, "expected": "ValueError immediately", "actual": "ValueError" if wrong_ok else "wrong behavior"})
`,
  },
  {
    slug: "parse-log-errors",
    worldSlug: "world-5-advanced",
    title: "Structured Log Parser & Error Counter",
    difficulty: "Easy",
    category: "Regex & Observability",
    xpReward: 110,
    prompt:
      "Given log lines formatted like `'2026-01-10T10:00:00Z [ERROR] auth-service: token expired'`, write `count_errors_by_service(lines: list[str]) -> dict[str, int]` returning counts of `[ERROR]` lines per service name. Ignore malformed lines and non-ERROR levels.",
    constraints: ["Use `re` cleanly with compiled pattern.", "Ignore DEBUG/INFO/WARN."],
    examples: [
      { input: "2 ERROR lines for etl, 1 INFO line for etl", output: "{'etl': 2}", explanation: "Only ERROR level counted." },
    ],
    starterCode: `import re

def count_errors_by_service(lines: list[str]) -> dict[str, int]:
    # TODO: Compile regex and aggregate ERROR counts
    pass
`,
    hints: ["Pattern: `r'^\\S+\\s+\\[ERROR\\]\\s+([a-zA-Z0-9_-]+):'`", "Use a plain dict or `collections.Counter` converted to `dict`."],
    solutionCode: `import re

ERROR_RE = re.compile(r"^\\S+\\s+\\[ERROR\\]\\s+([a-zA-Z0-9_-]+):")

def count_errors_by_service(lines: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for line in lines:
        match = ERROR_RE.match(line.strip())
        if match:
            svc = match.group(1)
            counts[svc] = counts.get(svc, 0) + 1
    return counts
`,
    explanation: "Pre-compiling regex once avoids re-compilation overhead across millions of log lines.",
    testHarness: `
logs = [
    "2026-01-10T10:00:00Z [INFO] etl: started",
    "2026-01-10T10:01:00Z [ERROR] etl-worker: schema mismatch",
    "2026-01-10T10:02:00Z [ERROR] auth_svc: timeout",
    "corrupt line without format",
    "2026-01-10T10:03:00Z [ERROR] etl-worker: retry exhausted",
]
actual = count_errors_by_service(logs)
expected = {"etl-worker": 2, "auth_svc": 1}
__pea_results__.append({"name": "parse_and_count", "passed": actual == expected, "expected": repr(expected), "actual": repr(actual)})
__pea_results__.append({"name": "empty", "passed": count_errors_by_service([]) == {}, "expected": "{}", "actual": repr(count_errors_by_service([]))})
`,
  },
  {
    slug: "validate-schema-batch",
    worldSlug: "world-7-data-engineering",
    title: "Batch Data Quality Gate (Valid vs Quarantine)",
    difficulty: "Medium",
    category: "Data Quality",
    xpReward: 140,
    prompt:
      "Write `partition_quality(records: list[dict]) -> tuple[list[dict], list[dict]]` returning `(valid, quarantined)`. A record is valid iff `user_id` is a non-empty string, `amount` is int/float > 0, and `email` contains `'@'`. Include an `'error'` reason string in quarantined copies without mutating originals.",
    constraints: ["Never mutate input dicts.", "Boolean values must NOT pass as numbers (watch out: `isinstance(True, int)` is True in Python!)."],
    examples: [
      { input: "[{'user_id':'u1','amount':20,'email':'a@b.com'}]", output: "([valid], [])", explanation: "Passes all 3 rules." },
    ],
    starterCode: `def partition_quality(records: list[dict]) -> tuple[list[dict], list[dict]]:
    valid, bad = [], []
    # TODO: Validate and route invalid rows with error reason
    return valid, bad
`,
    hints: ["Check `isinstance(amt, (int, float)) and not isinstance(amt, bool)`.", "Shallow-copy `{**rec, 'error': reason}` when quarantining."],
    solutionCode: `def partition_quality(records: list[dict]) -> tuple[list[dict], list[dict]]:
    valid: list[dict] = []
    quarantined: list[dict] = []
    for rec in records:
        uid = rec.get("user_id")
        amt = rec.get("amount")
        email = rec.get("email")
        if not isinstance(uid, str) or not uid.strip():
            quarantined.append({**rec, "error": "invalid_user_id"})
        elif isinstance(amt, bool) or not isinstance(amt, (int, float)) or amt <= 0:
            quarantined.append({**rec, "error": "invalid_amount"})
        elif not isinstance(email, str) or "@" not in email:
            quarantined.append({**rec, "error": "invalid_email"})
        else:
            valid.append(dict(rec))
    return valid, quarantined
`,
    explanation:
      "Routing bad rows to a quarantine / dead-letter table keeps pipelines moving while preserving auditability. Notice the Python gotcha: `bool` subclasses `int`!",
    testHarness: `
raw = [
    {"user_id": "u1", "amount": 50.0, "email": "a@b.com"},
    {"user_id": "", "amount": 10, "email": "a@b.com"},
    {"user_id": "u2", "amount": True, "email": "a@b.com"},
    {"user_id": "u3", "amount": -5, "email": "a@b.com"},
    {"user_id": "u4", "amount": 12, "email": "bad-email"},
]
v, q = partition_quality(raw)
__pea_results__.append({"name": "valid_count", "passed": len(v) == 1 and v[0]["user_id"] == "u1", "expected": "1 valid (u1)", "actual": repr(v)})
__pea_results__.append({"name": "quarantined_count_and_no_mutation", "passed": len(q) == 4 and all("error" in x for x in q) and "error" not in raw[1], "expected": "4 quarantined, input untouched", "actual": f"{len(q)} q, mutated={'error' in raw[1]}"})
`,
  },
];

export function getChallengeBySlug(slug: string): CodingChallenge | undefined {
  return CODING_CHALLENGES.find((c) => c.slug === slug);
}
