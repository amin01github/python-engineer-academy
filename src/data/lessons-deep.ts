import { LessonContent } from "@/lib/types";
import { findModuleBySlug } from "./curriculum-worlds";

const DEEP_LESSONS: Record<string, LessonContent> = {
  "w1-intro-to-python": {
    slug: "w1-intro-to-python",
    worldSlug: "world-1-foundations",
    moduleSlug: "w1-intro-to-python",
    orderIndex: 1,
    title: "Introduction to Python",
    subtitle: "Why the world's largest data platforms run on Python — and writing your very first executable program.",
    estimatedMinutes: 25,
    story: {
      title: "Midnight Alert at an E-Commerce Data Team",
      scenario:
        "Every night at 2:00 AM, 4 million order records arrive from payment APIs. Some have broken prices, others duplicate IDs. Yesterday, the spreadsheet crashed. Your team lead asks you to automate the check with a Python script.",
      stakes:
        "Mastering Python from zero lets you automate repetitive checks, transform millions of records reliably, and command engines like PySpark and Airflow.",
    },
    understand: {
      beginnerSummary:
        "Python is a readable, general-purpose programming language. You write plain English-like instructions top-to-bottom, and the Python interpreter executes them line by line.",
      deepTechnical: [
        "When you run `python script.py`, CPython first compiles your source text into bytecode (`.pyc`), then executes that bytecode inside the Python Virtual Machine (PVM).",
        "Python is dynamically typed (types live on objects, not variable names) and strongly typed (`'10' + 5` raises a `TypeError` instead of silently guessing).",
        "Indentation is syntax: Python uses 4 spaces to define code blocks instead of curly braces `{}`.",
      ],
      keyRules: [
        "Case matters: `Name` and `name` are different identifiers.",
        "Comments start with `#` and explain *why*, not *what*.",
        "Always save scripts as UTF-8 `.py` files and indent consistently with 4 spaces.",
      ],
      realWorldExamples: [
        { title: "ETL Orchestration", detail: "Apache Airflow DAGs are pure Python files defining task dependencies." },
        { title: "Cloud Analytics", detail: "Azure Databricks and AWS Glue run Python/PySpark jobs at petabyte scale." },
      ],
      dataEngineeringConnection:
        "Python is the glue language of modern Data Engineering: ingesting REST APIs, validating CSV/JSON schemas, orchestrating SQL transformations, and steering distributed Spark clusters.",
      commonMistakes: [
        { mistake: "Mixing tabs and spaces for indentation", fix: "Configure your editor to insert 4 spaces per Tab." },
        { mistake: "Writing `Print('hi')` with a capital P", fix: "Built-in functions are lowercase: `print('hi')`." },
      ],
    },
    visualize: {
      title: "How Python Runs Your Code",
      caption: "From human-readable source code to real execution inside CPython / Pyodide WASM.",
      kind: "flow",
      nodes: [
        { label: "pipeline.py", sub: "Human-readable source", tone: "blue" },
        { label: "Bytecode Compiler", sub: "Syntax check + .pyc", tone: "purple" },
        { label: "Python VM", sub: "Executes instructions", tone: "cyan" },
        { label: "Output / Side Effects", sub: "Stdout, DB, Parquet", tone: "emerald" },
      ],
    },
    codeExample: {
      title: "First Data Engineering Health Check",
      explanation: "Print a pipeline status banner, compute a valid record rate, and format output cleanly.",
      code: `pipeline_name = "daily_orders_etl"
total_rows = 1200
invalid_rows = 18

valid_rows = total_rows - invalid_rows
success_rate = (valid_rows / total_rows) * 100

print(f"Pipeline: {pipeline_name}")
print(f"Valid rows: {valid_rows} / {total_rows}")
print(f"Quality score: {success_rate:.2f}%")`,
      expectedOutput: `Pipeline: daily_orders_etl
Valid rows: 1182 / 1200
Quality score: 98.50%`,
    },
    experiment: {
      prompt: "Change `total_rows` and `invalid_rows`, add a `rejected_pct` variable, and print a clear warning message when `success_rate < 95`.",
      starterCode: `pipeline_name = "payments_ingest"
total_rows = 500
invalid_rows = 40

valid_rows = total_rows - invalid_rows
success_rate = (valid_rows / total_rows) * 100
print(f"[{pipeline_name}] success={success_rate:.1f}%")
# Experiment: print rejected_pct and add an if-check!
`,
      checkpoints: [
        "Run the script in the Python WASM runtime and verify real output.",
        "Calculate `rejected_pct = (invalid_rows / total_rows) * 100`.",
        "Add an `if success_rate < 95:` alert line.",
      ],
    },
    challenges: [
      {
        tier: "easy",
        title: "Welcome Banner Function",
        prompt: "Write `welcome(engineer: str) -> str` returning `'Ready to engineer, <name>!'`.",
        starterCode: `def welcome(engineer: str) -> str:
    # Return greeting string
    pass
`,
        solutionCode: `def welcome(engineer: str) -> str:
    return f"Ready to engineer, {engineer}!"
`,
        hints: ["Use an f-string: `f\"Ready to engineer, {engineer}!\"`."],
        testHarness: `
res = welcome("Ameen")
__pea_results__.append({"name": "greeting", "passed": res == "Ready to engineer, Ameen!", "expected": "'Ready to engineer, Ameen!'", "actual": repr(res)})
res2 = welcome("Ada")
__pea_results__.append({"name": "greeting_2", "passed": res2 == "Ready to engineer, Ada!", "expected": "'Ready to engineer, Ada!'", "actual": repr(res2)})
`,
      },
      {
        tier: "medium",
        title: "Pipeline Quality Rate",
        prompt: "Write `quality_rate(total: int, invalid: int) -> float` returning percentage of valid rows rounded to 2 decimals. If `total <= 0`, return `0.0`.",
        starterCode: `def quality_rate(total: int, invalid: int) -> float:
    # Handle total <= 0 safely
    pass
`,
        solutionCode: `def quality_rate(total: int, invalid: int) -> float:
    if total <= 0:
        return 0.0
    valid = max(0, total - invalid)
    return round((valid / total) * 100, 2)
`,
        hints: ["Guard against division by zero when `total <= 0`.", "Use `round(..., 2)`."],
        testHarness: `
__pea_results__.append({"name": "normal", "passed": quality_rate(1000, 25) == 97.5, "expected": "97.5", "actual": repr(quality_rate(1000, 25))})
__pea_results__.append({"name": "zero_total", "passed": quality_rate(0, 0) == 0.0, "expected": "0.0", "actual": repr(quality_rate(0, 0))})
__pea_results__.append({"name": "precision", "passed": quality_rate(3, 1) == 66.67, "expected": "66.67", "actual": repr(quality_rate(3, 1))})
`,
      },
      {
        tier: "hard",
        title: "SLA Status Classifier",
        prompt: "Write `classify_sla(success_rate: float) -> str` returning `'GREEN'` if `>= 99.0`, `'AMBER'` if `>= 95.0`, else `'RED'`.",
        starterCode: `def classify_sla(success_rate: float) -> str:
    pass
`,
        solutionCode: `def classify_sla(success_rate: float) -> str:
    if success_rate >= 99.0:
        return "GREEN"
    if success_rate >= 95.0:
        return "AMBER"
    return "RED"
`,
        hints: ["Check the highest threshold first (`>= 99.0`)."],
        testHarness: `
__pea_results__.append({"name": "green", "passed": classify_sla(99.5) == "GREEN", "expected": "GREEN", "actual": repr(classify_sla(99.5))})
__pea_results__.append({"name": "amber_edge", "passed": classify_sla(95.0) == "AMBER", "expected": "AMBER", "actual": repr(classify_sla(95.0))})
__pea_results__.append({"name": "red", "passed": classify_sla(94.9) == "RED", "expected": "RED", "actual": repr(classify_sla(94.9))})
`,
      },
    ],
    debugExercise: {
      tier: "debug",
      title: "Fix the Broken Metric Reporter",
      prompt: "This script crashes with a `TypeError` because it tries to concatenate a string and an integer. Fix `format_report(rows: int) -> str` so it returns `'Loaded 150 rows'`.",
      starterCode: `def format_report(rows: int) -> str:
    return "Loaded " + rows + " rows"
`,
      solutionCode: `def format_report(rows: int) -> str:
    return f"Loaded {rows} rows"
`,
      hints: ["Python is strongly typed — `'Loaded ' + 150` raises `TypeError`. Use an f-string or `str(rows)`."],
      testHarness: `
try:
    out = format_report(150)
    __pea_results__.append({"name": "fixed_type_error", "passed": out == "Loaded 150 rows", "expected": "'Loaded 150 rows'", "actual": repr(out)})
except Exception as e:
    __pea_results__.append({"name": "fixed_type_error", "passed": False, "expected": "'Loaded 150 rows'", "actual": f"Error: {e}"})
`,
    },
    interviewQuestions: [
      {
        question: "What does it mean that Python is both dynamically typed and strongly typed?",
        difficulty: "Junior",
        expectedPoints: [
          "Variable names don't have fixed declared types (dynamic).",
          "Values have strict types and Python refuses unsafe implicit coercion like `'5' + 2` (strong).",
        ],
        modelAnswer:
          "Dynamic typing means types are checked at runtime and attached to objects rather than variable labels — `x` can hold an int and later a str. Strong typing means Python won't silently coerce incompatible types: `'10' + 5` raises `TypeError` instead of returning `'105'` or `15`.",
      },
      {
        question: "Why do data engineers choose Python over Excel or manual scripts for ETL pipelines?",
        difficulty: "Mid",
        expectedPoints: ["Automation & reproducibility", "Testing & version control", "Scalability to PySpark/cloud"],
        modelAnswer:
          "Python pipelines are version-controlled, unit-testable, schedulable, observable via logs, and scale smoothly from small local CSVs to distributed PySpark jobs in Databricks without changing ecosystems.",
      },
    ],
    explainPrompt: {
      question: "In your own words, explain what happens between writing a Python line and seeing output on screen, and why Python rejects `'10' + 5`.",
      keyConcepts: ["interpreter", "bytecode", "dynamic", "strongly typed", "TypeError"],
      sampleStrongExplanation:
        "CPython compiles my script into bytecode and executes it on the Python Virtual Machine. Because Python is strongly typed, it refuses to guess whether `'10' + 5` means string concatenation or numeric addition, raising a `TypeError` to prevent silent data corruption.",
    },
    bossTest: [
      {
        id: "b1",
        prompt: "What happens when Python evaluates `'100' + 5`?",
        options: ["Returns '1005'", "Returns 105", "Raises TypeError", "Returns None"],
        correctIndex: 2,
        explanation: "Python is strongly typed and refuses implicit str + int coercion.",
      },
      {
        id: "b2",
        prompt: "How does Python group statements inside an `if` block or function?",
        options: ["Curly braces { }", "Consistent indentation (4 spaces)", "begin / end keywords", "Semicolons"],
        correctIndex: 1,
        explanation: "Whitespace indentation defines syntactic block scope in Python.",
      },
      {
        id: "b3",
        prompt: "Which statement is true about CPython execution?",
        options: [
          "Python compiles directly to x86 machine code before running",
          "Python compiles source to bytecode and runs it on the Python Virtual Machine",
          "Python ignores syntax errors until the line runs",
          "Variable names permanently lock their data type",
        ],
        correctIndex: 1,
        explanation: "CPython compiles `.py` source to bytecode and interprets it inside the PVM.",
      },
    ],
    revisionNotes: [
      "CPython: source `.py` → bytecode → Python Virtual Machine.",
      "Dynamically typed (runtime object types) + strongly typed (no silent `'10' + 5`).",
      "Use f-strings (`f'{val}'`) for safe, readable formatted output.",
      "4-space indentation defines code blocks.",
    ],
  },

  "w2-dictionaries": {
    slug: "w2-dictionaries",
    worldSlug: "world-2-data-structures",
    moduleSlug: "w2-dictionaries",
    orderIndex: 4,
    title: "Dictionaries",
    subtitle: "Hash maps under the hood: O(1) lookups, safe nesting access, grouping, and join patterns for ETL.",
    estimatedMinutes: 45,
    story: {
      title: "The 45-Minute Join That Should Take 0.4 Seconds",
      scenario:
        "A junior pipeline matches 100,000 orders against 50,000 customers using nested `for` loops over lists. That's 5 billion comparisons — it misses the morning SLA every day.",
      stakes:
        "Indexing customers in a dictionary (`customer_id -> customer_row`) reduces 5 billion checks to 150,000 O(1) lookups.",
    },
    understand: {
      beginnerSummary:
        "A dictionary stores `key: value` pairs so you can retrieve any value immediately using its unique key instead of scanning an entire list.",
      deepTechnical: [
        "Since Python 3.7, `dict` preserves insertion order while maintaining O(1) average lookup/insert/delete via open-addressed hash tables.",
        "Keys must be **hashable** (immutable types like `str`, `int`, `tuple` of immutables). Lists and dicts cannot be keys because mutating them would break the hash bucket.",
        "Use `d.get(key, default)` to avoid `KeyError`, and remember `d.get('user') or {}` when the JSON payload explicitly contains `\"user\": null`.",
      ],
      keyRules: [
        "Prefer `if key in d:` (O(1)) over scanning `d.keys()`.",
        "Never mutate a dictionary's size while iterating over `d.items()`; iterate `list(d.items())` instead.",
        "For counting or grouping, `dict.get(k, 0) + 1` or `collections.Counter` / `defaultdict` keeps code concise.",
      ],
      realWorldExamples: [
        { title: "Hash Join in Python", detail: "Index a dimension table by primary key to enrich streaming fact records in O(1)." },
        { title: "Schema Mapping", detail: "Rename vendor CSV headers using a canonical column dictionary." },
      ],
      dataEngineeringConnection:
        "Every JSON payload parses into nested Python dicts/lists. Every Spark broadcast join and SQL hash join applies this exact hash-table principle at cluster scale.",
      commonMistakes: [
        { mistake: "Accessing `row['email']` on untrusted API payloads", fix: "Use `row.get('email')` and handle `None` explicitly." },
        { mistake: "Using a `list` as a dictionary key", fix: "Convert composite keys to a `tuple`, e.g. `(tenant_id, order_id)`." },
      ],
    },
    visualize: {
      title: "List Scan vs Dictionary Hash Lookup",
      caption: "Hash tables compute bucket index directly from the key instead of scanning row by row.",
      kind: "pipeline",
      nodes: [
        { label: "Key: 'cust_882'", sub: "hash(key) % table_size", tone: "blue" },
        { label: "Hash Bucket #14", sub: "Direct O(1) jump", tone: "purple" },
        { label: "Record Found", sub: "{'tier': 'gold', ...}", tone: "emerald" },
      ],
    },
    codeExample: {
      title: "In-Memory Dimension Lookup (Hash Join)",
      explanation: "Enrich order records with customer tier in O(n + m) time instead of O(n × m).",
      code: `customers = [
    {"id": "c1", "tier": "enterprise"},
    {"id": "c2", "tier": "growth"},
]
orders = [
    {"order_id": "o101", "customer_id": "c1", "amount": 450},
    {"order_id": "o102", "customer_id": "c9", "amount": 120},
]

# Build O(1) lookup index
tier_by_customer = {c["id"]: c["tier"] for c in customers}

enriched = [
    {**o, "tier": tier_by_customer.get(o["customer_id"], "unknown")}
    for o in orders
]
print(enriched)`,
      expectedOutput: `[{'order_id': 'o101', 'customer_id': 'c1', 'amount': 450, 'tier': 'enterprise'}, {'order_id': 'o102', 'customer_id': 'c9', 'amount': 120, 'tier': 'unknown'}]`,
    },
    experiment: {
      prompt: "Add a third customer `c9` with tier `'starter'`, plus compute total revenue grouped by `tier` using a dictionary accumulator.",
      starterCode: `orders = [
    {"order_id": "o1", "tier": "enterprise", "amount": 500},
    {"order_id": "o2", "tier": "growth", "amount": 120},
    {"order_id": "o3", "tier": "enterprise", "amount": 300},
]
revenue_by_tier = {}
for o in orders:
    t = o["tier"]
    revenue_by_tier[t] = revenue_by_tier.get(t, 0) + o["amount"]
print(revenue_by_tier)
`,
      checkpoints: ["Print total revenue per tier.", "Sort tiers by descending revenue."],
    },
    challenges: [
      {
        tier: "easy",
        title: "Safe Nested Getter",
        prompt: "Write `get_city(user: dict) -> str` returning `user['address']['city']` if present and non-empty, else `'UNKNOWN'`.",
        starterCode: `def get_city(user: dict) -> str:
    pass
`,
        solutionCode: `def get_city(user: dict) -> str:
    addr = user.get("address") or {}
    city = addr.get("city")
    return city if city else "UNKNOWN"
`,
        hints: ["Guard against `user['address']` being `None` or missing."],
        testHarness: `
__pea_results__.append({"name": "present", "passed": get_city({"address": {"city": "Seattle"}}) == "Seattle", "expected": "Seattle", "actual": repr(get_city({"address": {"city": "Seattle"}}))})
__pea_results__.append({"name": "null_addr", "passed": get_city({"address": None}) == "UNKNOWN", "expected": "UNKNOWN", "actual": repr(get_city({"address": None}))})
__pea_results__.append({"name": "missing", "passed": get_city({}) == "UNKNOWN", "expected": "UNKNOWN", "actual": repr(get_city({}))})
`,
      },
      {
        tier: "medium",
        title: "Group Revenue by Category",
        prompt: "Write `revenue_by_category(items: list[dict]) -> dict[str, float]` summing `amount` per `category`, rounded to 2 decimals.",
        starterCode: `def revenue_by_category(items: list[dict]) -> dict[str, float]:
    pass
`,
        solutionCode: `def revenue_by_category(items: list[dict]) -> dict[str, float]:
    totals: dict[str, float] = {}
    for item in items:
        cat = item.get("category") or "uncategorized"
        totals[cat] = round(totals.get(cat, 0.0) + float(item.get("amount") or 0.0), 2)
    return totals
`,
        hints: ["Use `totals.get(cat, 0.0) + amount`."],
        testHarness: `
data = [{"category": "books", "amount": 12.5}, {"category": "tech", "amount": 99.9}, {"category": "books", "amount": 7.5}]
res = revenue_by_category(data)
__pea_results__.append({"name": "grouped_sum", "passed": res == {"books": 20.0, "tech": 99.9}, "expected": "{'books': 20.0, 'tech': 99.9}", "actual": repr(res)})
`,
      },
      {
        tier: "hard",
        title: "Invert Unique Lookup Map",
        prompt: "Write `index_by_composite_key(rows: list[dict]) -> dict[tuple, dict]` keyed by `(region, id)`.",
        starterCode: `def index_by_composite_key(rows: list[dict]) -> dict[tuple, dict]:
    pass
`,
        solutionCode: `def index_by_composite_key(rows: list[dict]) -> dict[tuple, dict]:
    return {(r["region"], r["id"]): r for r in rows}
`,
        hints: ["Tuples are immutable and hashable, making them valid composite dict keys."],
        testHarness: `
rows = [{"region": "us", "id": 1, "v": "a"}, {"region": "eu", "id": 1, "v": "b"}]
idx = index_by_composite_key(rows)
__pea_results__.append({"name": "composite_tuple_key", "passed": idx.get(("eu", 1), {}).get("v") == "b" and len(idx) == 2, "expected": "v='b'", "actual": repr(idx)})
`,
      },
    ],
    debugExercise: {
      tier: "debug",
      title: "Fix Unhashable Key & KeyError",
      prompt: "This function crashes when building a composite key using a list `[region, code]`. Fix it to use a hashable tuple key and avoid KeyError on lookup.",
      starterCode: `def build_lookup(records):
    lookup = {}
    for r in records:
        key = [r["region"], r["code"]]
        lookup[key] = r["name"]
    return lookup
`,
      solutionCode: `def build_lookup(records):
    lookup = {}
    for r in records:
        key = (r["region"], r["code"])
        lookup[key] = r["name"]
    return lookup
`,
      hints: ["Lists are mutable and unhashable. Change `[...]` to `(...)`."],
      testHarness: `
try:
    out = build_lookup([{"region": "ap", "code": 7, "name": "Mumbai"}])
    __pea_results__.append({"name": "tuple_key_fixed", "passed": out == {("ap", 7): "Mumbai"}, "expected": "{('ap', 7): 'Mumbai'}", "actual": repr(out)})
except Exception as e:
    __pea_results__.append({"name": "tuple_key_fixed", "passed": False, "expected": "{('ap', 7): 'Mumbai'}", "actual": f"Error: {e}"})
`,
    },
    interviewQuestions: [
      {
        question: "Why can't a Python `list` be used as a dictionary key, and what do you use instead?",
        difficulty: "Mid",
        expectedPoints: ["Lists are mutable so their hash would change.", "Use a tuple of immutable values."],
        modelAnswer:
          "Dict keys must be hashable so their bucket remains stable for the lifetime of the entry. Because lists are mutable, Python sets `__hash__ = None`. Use a `tuple` (e.g. `(region, user_id)`) or `frozenset` for composite keys.",
      },
    ],
    explainPrompt: {
      question: "Explain how a dictionary speeds up joining two datasets in Python compared to nested list loops.",
      keyConcepts: ["hash table", "O(1)", "O(n*m)", "key", "memory"],
      sampleStrongExplanation:
        "Nested list loops compare every order against every customer in O(n*m). Indexing customers in a dict builds a hash table once in O(m), then each order looks up its customer in O(1) average time, cutting total runtime to O(n+m) at the cost of O(m) RAM.",
    },
    bossTest: [
      {
        id: "b1",
        prompt: "What is the average time complexity of `key in my_dict`?",
        options: ["O(n)", "O(log n)", "O(1)", "O(n log n)"],
        correctIndex: 2,
        explanation: "Dictionaries use hash tables for O(1) average-case key lookup.",
      },
      {
        id: "b2",
        prompt: "Which value is safe to use as a dictionary key?",
        options: ["['us', 1]", "{'id': 1}", "('us', 1)", "{1, 2}"],
        correctIndex: 2,
        explanation: "Tuples containing immutable items are hashable; lists, dicts, and sets are mutable.",
      },
    ],
    revisionNotes: [
      "Dicts preserve insertion order (Python 3.7+) with O(1) average lookup.",
      "Always guard API dicts with `d.get('nested') or {}`.",
      "Use tuples as composite keys for multi-column lookups/joins.",
    ],
  },

  "w3-generators": {
    slug: "w3-generators",
    worldSlug: "world-3-functions",
    moduleSlug: "w3-generators",
    orderIndex: 13,
    title: "Generators",
    subtitle: "Process 50GB files on a 4GB container using lazy evaluation and `yield`.",
    estimatedMinutes: 50,
    story: {
      title: "Exit Code 137: OOMKilled at 3:14 AM",
      scenario:
        "Your ETL job works perfectly on a 50MB staging CSV. In production, the 18GB file crashes the worker with `OOMKilled` because `f.readlines()` loads every line into RAM at once.",
      stakes:
        "Replacing eager lists with lazy generators keeps memory flat at O(1) regardless of whether the file has 100 rows or 100 million rows.",
    },
    understand: {
      beginnerSummary:
        "A generator function uses `yield` instead of `return`. It produces one value at a time, pauses its state, and resumes when the caller asks for the next item.",
      deepTechnical: [
        "Calling a generator function returns a generator object immediately without executing its body.",
        "Each `next()` runs until the next `yield`, preserves local variables and instruction pointer on the heap frame, and returns the yielded value.",
        "Generators are single-pass iterators: once exhausted, iterating again yields nothing.",
      ],
      keyRules: [
        "Use generator pipelines to chain extract → filter → transform lazily.",
        "Use lists when you need random indexing (`x[5]`), `len()`, or multiple passes.",
        "Remember: raising validation errors inside a generator only runs when iterated.",
      ],
      realWorldExamples: [
        { title: "Streaming CSV/JSONL", detail: "Read, cleanse, and batch-insert 20GB logs with <100MB RAM." },
        { title: "Paginated REST APIs", detail: "`yield from page['items']` while fetching next cursor pages on demand." },
      ],
      dataEngineeringConnection:
        "Generators are Python's single-node analog to Spark's lazy evaluation: build the transformation chain cheaply, pull only what you need.",
      commonMistakes: [
        { mistake: "Iterating over the same generator twice expecting rows the second time", fix: "Consume once or materialize only small summarized results." },
        { mistake: "Writing `sum([x for x in huge])` with square brackets", fix: "Drop brackets for a generator expression: `sum(x for x in huge)`." },
      ],
    },
    visualize: {
      title: "Eager List vs Lazy Generator Pipeline",
      caption: "Only one record lives in RAM at a time in a streaming generator chain.",
      kind: "pipeline",
      nodes: [
        { label: "read_lines()", sub: "yield 1 row", tone: "blue" },
        { label: "parse_json()", sub: "yield 1 dict", tone: "purple" },
        { label: "filter_valid()", sub: "drop bad rows", tone: "cyan" },
        { label: "batch_insert()", sub: "flush every 1,000", tone: "emerald" },
      ],
    },
    codeExample: {
      title: "Chaining a Zero-Copy Streaming Pipeline",
      explanation: "Process records lazily without allocating intermediate lists.",
      code: `def raw_rows():
    for i in range(1, 7):
        yield {"id": i, "amount": i * 10 if i != 3 else -5}

def valid_only(rows):
    for r in rows:
        if r["amount"] > 0:
            yield r

def total_stream(rows):
    return sum(r["amount"] for r in rows)

pipeline = valid_only(raw_rows())
print("Total valid amount:", total_stream(pipeline))
print("Second pass (exhausted):", list(pipeline))`,
      expectedOutput: `Total valid amount: 180
Second pass (exhausted): []`,
    },
    experiment: {
      prompt: "Add a `with_tax(rows, rate=0.1)` generator stage between `valid_only` and `total_stream`.",
      starterCode: `def raw():
    for x in [10, -2, 20, 30]:
        yield x

def positive(stream):
    for x in stream:
        if x > 0:
            yield x

print(list(positive(raw())))
`,
      checkpoints: ["Chain a second generator stage without creating a list."],
    },
    challenges: [
      {
        tier: "easy",
        title: "Yield Positive Numbers",
        prompt: "Write generator `only_positive(nums)` yielding items `> 0`.",
        starterCode: `def only_positive(nums):
    pass
`,
        solutionCode: `def only_positive(nums):
    for n in nums:
        if n > 0:
            yield n
`,
        hints: ["Use `yield n` inside an `if n > 0:` branch."],
        testHarness: `
import types
g = only_positive([-1, 0, 5, -3, 9])
__pea_results__.append({"name": "is_gen", "passed": isinstance(g, types.GeneratorType), "expected": "generator", "actual": type(g).__name__})
__pea_results__.append({"name": "values", "passed": list(g) == [5, 9], "expected": "[5, 9]", "actual": repr(list(g))})
`,
      },
      {
        tier: "medium",
        title: "Running Total Generator",
        prompt: "Write generator `running_sum(nums)` yielding cumulative sums lazily.",
        starterCode: `def running_sum(nums):
    pass
`,
        solutionCode: `def running_sum(nums):
    total = 0
    for n in nums:
        total += n
        yield total
`,
        hints: ["Keep `total = 0`, add each `n`, and `yield total`."],
        testHarness: `
__pea_results__.append({"name": "cumsum", "passed": list(running_sum([2, 3, 5])) == [2, 5, 10], "expected": "[2, 5, 10]", "actual": repr(list(running_sum([2, 3, 5])))})
`,
      },
      {
        tier: "hard",
        title: "Recursive Flatten Generator",
        prompt: "Write `flatten_nested(tree)` using `yield from` to lazily flatten arbitrarily nested lists.",
        starterCode: `def flatten_nested(tree):
    pass
`,
        solutionCode: `def flatten_nested(tree):
    for item in tree:
        if isinstance(item, list):
            yield from flatten_nested(item)
        else:
            yield item
`,
        hints: ["Recurse with `yield from flatten_nested(item)` when `isinstance(item, list)`."],
        testHarness: `
__pea_results__.append({"name": "deep_flatten", "passed": list(flatten_nested([1, [2, [3, 4]], 5])) == [1, 2, 3, 4, 5], "expected": "[1, 2, 3, 4, 5]", "actual": repr(list(flatten_nested([1, [2, [3, 4]], 5])))})
`,
      },
    ],
    debugExercise: {
      tier: "debug",
      title: "Fix Exhausted Generator Bug",
      prompt: "This function computes `count` and `total` from a generator, but `total` is always 0 because the generator was exhausted! Fix it to work in a single pass.",
      starterCode: `def stats(gen):
    count = sum(1 for _ in gen)
    total = sum(gen)
    return count, total
`,
      solutionCode: `def stats(gen):
    count = 0
    total = 0
    for value in gen:
        count += 1
        total += value
    return count, total
`,
      hints: ["Iterate through `gen` exactly once, updating both `count` and `total` inside the loop."],
      testHarness: `
res = stats(x for x in [10, 20, 30])
__pea_results__.append({"name": "single_pass_stats", "passed": res == (3, 60), "expected": "(3, 60)", "actual": repr(res)})
`,
    },
    interviewQuestions: [
      {
        question: "When would you choose a generator over a list in a production ETL pipeline?",
        difficulty: "Senior (4+ yr)",
        expectedPoints: ["O(1) memory vs O(n)", "Single-pass caveat", "Lazy backpressure & chunking"],
        modelAnswer:
          "Use generators when streaming large files or paginated APIs to keep container memory bounded at O(1). Use lists when datasets fit comfortably in RAM and you need random indexing, sorting, or multiple passes.",
      },
    ],
    explainPrompt: {
      question: "Explain `yield` vs `return` and why iterating a generator twice gives an empty second pass.",
      keyConcepts: ["yield", "pause", "state", "iterator", "exhausted", "O(1)"],
      sampleStrongExplanation:
        "`return` ends a function permanently and discards local state. `yield` pauses execution, emits one value, and preserves state on the frame for the next `next()` call. Because generators are single-pass iterators, once StopIteration is reached they cannot rewind.",
    },
    bossTest: [
      {
        id: "b1",
        prompt: "What memory complexity does a streaming generator processing 100M lines have?",
        options: ["O(n)", "O(n log n)", "O(1)", "O(n^2)"],
        correctIndex: 2,
        explanation: "Only the current yielded item resides in memory.",
      },
      {
        id: "b2",
        prompt: "What happens when you convert an already-exhausted generator to `list(g)`?",
        options: ["It restarts automatically", "It returns []", "It raises MemoryError", "It caches the old values"],
        correctIndex: 1,
        explanation: "Generators are single-use iterators and yield nothing once exhausted.",
      },
    ],
    revisionNotes: [
      "Generators yield lazily (`O(1)` memory) — ideal for large ETL streams.",
      "Single-pass only: never assume you can loop over a generator twice.",
      "`sum(x for x in data)` avoids allocating an intermediate list.",
    ],
  },
};

/**
 * Generates a rich, topic-accurate, fully executable 10-step lesson for any module
 * in any of the 9 Worlds, returning handcrafted deep content where authored.
 */
export function getLessonForModule(moduleSlug: string): LessonContent | null {
  if (DEEP_LESSONS[moduleSlug]) return DEEP_LESSONS[moduleSlug];

  const found = findModuleBySlug(moduleSlug);
  if (!found) return null;
  const { world, module: mod } = found;
  const topicList = mod.keyTopics.join(", ");
  const safeFn = mod.slug.replace(/[^a-z0-9]/g, "_").replace(/^[0-9]/, "m_$&");

  return {
    slug: mod.slug,
    worldSlug: world.slug,
    moduleSlug: mod.slug,
    orderIndex: mod.orderIndex,
    title: mod.title,
    subtitle: mod.summary,
    estimatedMinutes: mod.estimatedMinutes,
    story: {
      title: `Production Scenario: ${mod.title}`,
      scenario: `Your team at a cloud data platform is scaling a daily ingestion pipeline that processes millions of events. A code review flags ${mod.title.toLowerCase()} as a weak link causing either silent data bugs, slow runtimes, or fragile maintenance.`,
      stakes: `Mastering ${mod.title} inside ${world.shortTitle} is part of demonstrating 4+ year Data Engineer depth in technical rounds at Amazon, Google, and Microsoft.`,
    },
    understand: {
      beginnerSummary: `${mod.summary} Focus on understanding core concepts first: ${topicList}.`,
      deepTechnical: [
        `Core pillar: ${mod.keyTopics[0] || mod.title} directly impacts correctness, readability, and runtime behavior in Python pipelines.`,
        `When scaling beyond small sample inputs, think about edge cases (None/null, empty inputs, malformed types) and complexity trade-offs.`,
        `In ${world.title}, ${mod.title} composes directly with testing, observability, and clean modular interfaces.`,
      ],
      keyRules: [
        `Understand the exact contract (input types → output shape → failure mode) for ${mod.title}.`,
        `Practice reading tracebacks and testing boundary cases before trusting happy-path output.`,
        `Prefer explicit, maintainable code over clever one-liners that hide bugs during 2 AM incidents.`,
      ],
      realWorldExamples: [
        {
          title: "Ingestion & Cleansing",
          detail: `Applying ${mod.title} cleanly keeps malformed upstream API/CSV records from corrupting downstream analytics tables.`,
        },
        {
          title: "Code Review Bar",
          detail: `Experienced engineers verify how ${mod.keyTopics.slice(0, 2).join(" and ")} behave when input size grows 100×.`,
        },
      ],
      dataEngineeringConnection: `Inside real ETL platforms (Airflow, Databricks, cloud warehouses), ${mod.title} shows up daily when building reliable transformations, validating schemas, and debugging SLA misses.`,
      commonMistakes: [
        {
          mistake: `Testing ${mod.title} only on clean, non-empty sample rows`,
          fix: "Always add test cases for empty collections, None/missing keys, and unexpected types.",
        },
        {
          mistake: "Swallowing errors silently without structured context",
          fix: "Raise or log specific, actionable errors including record IDs and stage names.",
        },
      ],
    },
    visualize: {
      title: `${mod.title} Execution Flow`,
      caption: `Apply the ${world.shortTitle} mental model: Input → ${mod.title} → Validated Output.`,
      kind: "flow",
      nodes: [
        { label: "Raw Input", sub: "Untrusted records", tone: "blue" },
        { label: mod.keyTopics[0] || "Core Logic", sub: mod.title, tone: "purple" },
        { label: "Verify Edge Cases", sub: "Null / empty / type", tone: "cyan" },
        { label: "Clean Output", sub: "Ready for downstream", tone: "emerald" },
      ],
    },
    codeExample: {
      title: `Practical ${mod.title} Pattern`,
      explanation: `Run this clean reference snippet demonstrating defensive handling and clear output for ${mod.title}.`,
      code: `# ${world.title} — ${mod.title}
records = [
    {"id": "rec-1", "topic": "${mod.keyTopics[0] || "core"}", "value": 42, "valid": True},
    {"id": "rec-2", "topic": "${mod.keyTopics[1] || "edge"}", "value": None, "valid": False},
    {"id": "rec-3", "topic": "${mod.keyTopics[0] || "core"}", "value": 108, "valid": True},
]

def summarize(rows: list[dict]) -> dict:
    clean = [r["value"] for r in rows if r.get("valid") and r.get("value") is not None]
    return {
        "module": "${mod.title}",
        "total_rows": len(rows),
        "valid_count": len(clean),
        "sum_value": sum(clean),
    }

print(summarize(records))`,
      expectedOutput: `{'module': '${mod.title}', 'total_rows': 3, 'valid_count': 2, 'sum_value': 150}`,
    },
    experiment: {
      prompt: `Modify the sample data to test an empty list, a negative number, and a missing key, then re-run in Python WASM to observe real behavior.`,
      starterCode: `# Experiment sandbox for: ${mod.title}
# Key topics: ${topicList}
sample = [10, 25, None, 40, -5]
cleaned = [x for x in sample if isinstance(x, (int, float)) and x > 0]
print("Cleaned:", cleaned)
print("Count:", len(cleaned), "Total:", sum(cleaned))
`,
      checkpoints: [
        "Execute the code in the browser Python runtime.",
        "Add a custom edge case (empty list or string value) and handle it safely.",
        "Print a clear summary message showing input vs valid counts.",
      ],
    },
    challenges: [
      {
        tier: "easy",
        title: `Clean Records (${mod.title})`,
        prompt: `Write \`clean_values(items: list) -> list\` that keeps only positive ints/floats (exclude \`bool\`, \`None\`, strings, and values <= 0).`,
        starterCode: `def clean_values(items: list) -> list:
    # Keep only valid positive numeric values
    pass
`,
        solutionCode: `def clean_values(items: list) -> list:
    return [
        x for x in items
        if isinstance(x, (int, float)) and not isinstance(x, bool) and x > 0
    ]
`,
        hints: ["Remember `isinstance(True, int)` is True in Python — explicitly exclude booleans."],
        testHarness: `
act = clean_values([10, None, "5", True, -3, 0, 2.5])
__pea_results__.append({"name": "filters_valid_numbers", "passed": act == [10, 2.5], "expected": "[10, 2.5]", "actual": repr(act)})
__pea_results__.append({"name": "empty", "passed": clean_values([]) == [], "expected": "[]", "actual": repr(clean_values([]))})
`,
      },
      {
        tier: "medium",
        title: `Key Metrics Summary (${world.shortTitle})`,
        prompt: `Write \`compute_metrics(records: list[dict]) -> dict\` returning \`{"total": int, "valid": int, "rejected": int}\` where a record is valid iff \`record.get("id")\` is truthy and \`record.get("value")\` is not None.`,
        starterCode: `def compute_metrics(records: list[dict]) -> dict:
    pass
`,
        solutionCode: `def compute_metrics(records: list[dict]) -> dict:
    valid = sum(1 for r in records if r.get("id") and r.get("value") is not None)
    total = len(records)
    return {"total": total, "valid": valid, "rejected": total - valid}
`,
        hints: ["Use `r.get('value') is not None` so `0` still counts as a valid value!"],
        testHarness: `
rows = [{"id": "1", "value": 0}, {"id": "2", "value": None}, {"id": "", "value": 5}]
res = compute_metrics(rows)
__pea_results__.append({"name": "zero_is_valid", "passed": res == {"total": 3, "valid": 1, "rejected": 2}, "expected": "{'total': 3, 'valid': 1, 'rejected': 2}", "actual": repr(res)})
`,
      },
      {
        tier: "hard",
        title: `Deduplicated Stable Transform (${mod.title})`,
        prompt: `Write \`unique_ordered(keys: list[str]) -> list[str]\` removing duplicates while preserving first-seen order in O(n) time.`,
        starterCode: `def unique_ordered(keys: list[str]) -> list[str]:
    pass
`,
        solutionCode: `def unique_ordered(keys: list[str]) -> list[str]:
    seen = set()
    out = []
    for k in keys:
        if k not in seen:
            seen.add(k)
            out.append(k)
    return out
`,
        hints: ["Track observed keys in a `set` for O(1) checks while appending to `out`."],
        testHarness: `
r = unique_ordered(["b", "a", "b", "c", "a", "d"])
__pea_results__.append({"name": "preserves_order", "passed": r == ["b", "a", "c", "d"], "expected": "['b', 'a', 'c', 'd']", "actual": repr(r)})
__pea_results__.append({"name": "empty", "passed": unique_ordered([]) == [], "expected": "[]", "actual": repr(unique_ordered([]))})
`,
      },
    ],
    debugExercise: {
      tier: "debug",
      title: `Fix Silent Zero-Drop Bug (${mod.title})`,
      prompt: `This function accidentally drops valid \`0\` values because it checks \`if val:\` instead of \`if val is not None:\`. Fix \`extract_scores(rows)\` so \`0\` is preserved.`,
      starterCode: `def extract_scores(rows: list[dict]) -> list:
    out = []
    for row in rows:
        val = row.get("score")
        if val:
            out.append(val)
    return out
`,
      solutionCode: `def extract_scores(rows: list[dict]) -> list:
    out = []
    for row in rows:
        val = row.get("score")
        if val is not None:
            out.append(val)
    return out
`,
      hints: ["In Python, `0` is falsy! Check identity with `if val is not None:`."],
      testHarness: `
res = extract_scores([{"score": 0}, {"score": None}, {"score": 15}, {}])
__pea_results__.append({"name": "preserves_zero", "passed": res == [0, 15], "expected": "[0, 15]", "actual": repr(res)})
`,
    },
    interviewQuestions: [
      {
        question: `How does ${mod.title} affect correctness and performance in a production Python pipeline?`,
        difficulty: world.orderIndex >= 7 ? "Senior (4+ yr)" : world.orderIndex >= 4 ? "Mid" : "Junior",
        expectedPoints: [
          `Explain the core concepts: ${topicList}.`,
          "Identify at least one edge case (null/empty/type mismatch).",
          "Mention time/memory impact when scaling data volume.",
        ],
        modelAnswer: `Strong engineers apply ${mod.title} (${topicList}) with explicit contracts, guard against null/empty/malformed inputs (e.g. checking \`is not None\` rather than truthiness), and evaluate O(n) vs O(n²) or memory streaming implications before shipping.`,
      },
    ],
    explainPrompt: {
      question: `Teach ${mod.title} (${topicList}) in plain language to a teammate, including one mistake to avoid and one Data Engineering use case.`,
      keyConcepts: [...mod.keyTopics.slice(0, 3), "edge case", "pipeline"],
      sampleStrongExplanation: `${mod.summary} Key concepts include ${topicList}. In a production ETL pipeline, we must validate edge cases like None/empty inputs and watch memory/time complexity when scaling to millions of rows.`,
    },
    bossTest: [
      {
        id: `${safeFn}_q1`,
        prompt: `Why is \`if val is not None:\` safer than \`if val:\` when validating numeric ETL fields?`,
        options: [
          "It runs 10x faster",
          "Because `0` and `0.0` are falsy and `if val:` silently drops valid zeros",
          "`if val:` raises a TypeError on integers",
          "They behave identically in Python",
        ],
        correctIndex: 1,
        explanation: "Truthiness treats `0`, `0.0`, `''`, and `[]` as False, causing silent data loss on valid zeros.",
      },
      {
        id: `${safeFn}_q2`,
        prompt: `Which set of topics belongs directly to **${mod.title}**?`,
        options: [
          topicList,
          "CSS Grid, Flexbox, DOM refs",
          "BIOS interrupts, Kernel paging",
          "Photoshop layers, Vector paths",
        ],
        correctIndex: 0,
        explanation: `${mod.title} covers: ${topicList}.`,
      },
      {
        id: `${safeFn}_q3`,
        prompt: `What defines an experienced Data Engineer's approach to ${mod.title}?`,
        options: [
          "Skipping error checks to ship faster",
          "Hardcoding local file paths and using print() for alerts",
          "Handling edge cases explicitly, verifying complexity/memory, and keeping logic testable",
          "Catching every error with bare `except: pass`",
        ],
        correctIndex: 2,
        explanation: "Reliability, testability, edge-case rigor, and scale awareness separate senior engineers from beginners.",
      },
    ],
    revisionNotes: [
      `${mod.title}: ${mod.summary}`,
      `Core concepts: ${topicList}.`,
      "Always check `is not None` for numeric fields where 0 is valid.",
      "Exclude booleans when checking numeric types (`not isinstance(x, bool)`).",
    ],
  };
}
