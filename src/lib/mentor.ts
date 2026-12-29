export interface RubricEvaluation {
  score: number;
  breakdown: {
    correctness: number;
    depth: number;
    practicality: number;
    clarity: number;
    edgeCases: number;
    performance: number;
  };
  matchedKeywords: string[];
  missingKeywords: string[];
  feedback: string;
  mode: "ai" | "deterministic";
}

export function evaluateAnswerDeterministic(
  answerText: string,
  rubricKeywords: string[],
  expectedPoints: string[] = []
): RubricEvaluation {
  const clean = answerText.trim().toLowerCase();
  const wordCount = clean ? clean.split(/\s+/).length : 0;

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of rubricKeywords) {
    const token = kw.toLowerCase();
    if (clean.includes(token)) matchedKeywords.push(kw);
    else missingKeywords.push(kw);
  }

  const coverage = rubricKeywords.length
    ? matchedKeywords.length / rubricKeywords.length
    : Math.min(1, wordCount / 40);

  const hasEdgeCases = /(edge|null|none|empty|duplicate|missing|error|exception|retry|fail|corrupt|invalid)/.test(clean);
  const hasPerf = /(o\(|memory|time|complex|stream|chunk|generator|batch|index|partition|shuffle|cache|broadcast|cpu|i\/o)/.test(clean);
  const hasPractical = /(pipeline|etl|api|database|sql|csv|json|spark|dataframe|log|prod|monitor|alert|idempoten|transaction)/.test(clean);
  const hasStructure = wordCount >= 25 && /[.,;:\n]/.test(answerText);

  const buzzwordPenalty = wordCount < 10 ? 0.55 : wordCount < 20 ? 0.8 : 1.0;

  const correctness = Math.round(Math.min(100, (30 + coverage * 70) * buzzwordPenalty));
  const depth = Math.round(Math.min(100, (20 + Math.min(1, wordCount / 75) * 40 + coverage * 40) * buzzwordPenalty));
  const practicality = Math.round(Math.min(100, (hasPractical ? 75 : 35) + coverage * 25) * buzzwordPenalty);
  const clarity = Math.round(Math.min(100, (hasStructure ? 72 : 42) + Math.min(28, wordCount * 0.4)));
  const edgeCases = Math.round(Math.min(100, (hasEdgeCases ? 80 : 30) + coverage * 20) * buzzwordPenalty);
  const performance = Math.round(Math.min(100, (hasPerf ? 80 : 32) + coverage * 20) * buzzwordPenalty);

  const score = Math.round(
    correctness * 0.3 +
      depth * 0.2 +
      practicality * 0.15 +
      clarity * 0.1 +
      edgeCases * 0.15 +
      performance * 0.1
  );

  const parts: string[] = [];
  if (score >= 80) {
    parts.push("Strong technical answer with experienced-level signal.");
  } else if (score >= 60) {
    parts.push("Solid foundation — tighten a few production-grade specifics to reach senior bar.");
  } else {
    parts.push("Good start, but needs deeper technical precision and concrete examples.");
  }

  if (matchedKeywords.length) {
    parts.push(`Covered key concepts: ${matchedKeywords.slice(0, 6).join(", ")}.`);
  }
  if (missingKeywords.length) {
    parts.push(`Strengthen by addressing: ${missingKeywords.slice(0, 4).join(", ")}.`);
  }
  if (!hasEdgeCases) {
    parts.push("Tip: call out edge cases (nulls, empty inputs, duplicates, or partial failures).");
  }
  if (!hasPerf) {
    parts.push("Tip: discuss memory/time complexity or scaling trade-offs (e.g. O(n), streaming, chunking).");
  }
  if (expectedPoints.length && score < 75) {
    parts.push(`Check expected point: "${expectedPoints[0]}"`);
  }

  return {
    score,
    breakdown: { correctness, depth, practicality, clarity, edgeCases, performance },
    matchedKeywords,
    missingKeywords,
    feedback: parts.join(" "),
    mode: "deterministic",
  };
}

export function getMentorStatus() {
  const provider = (process.env.AI_PROVIDER || "openai").toLowerCase();
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const active =
    (provider === "openai" && hasOpenAi) ||
    (provider === "anthropic" && hasAnthropic) ||
    (provider === "gemini" && hasGemini);

  return {
    configured: active,
    provider: active ? provider : "built-in-heuristic",
    availableProviders: {
      openai: hasOpenAi,
      anthropic: hasAnthropic,
      gemini: hasGemini,
    },
  };
}

export async function askMentor(params: {
  prompt: string;
  mode: "explain" | "hint" | "review" | "interview" | "gap";
  code?: string;
  context?: string;
}): Promise<{ reply: string; provider: string; suggestions: string[] }> {
  const status = getMentorStatus();

  if (status.configured) {
    const systemMsg =
      "You are the Python Engineer Academy AI Mentor. Train an absolute beginner to think, code, debug, and communicate like a 4+ year Data Engineer targeting Amazon, Google, and Microsoft. Give clear, accurate, step-by-step explanations with practical data engineering context. Never fabricate benchmark numbers or falsely praise weak code.";
    const userMsg = [
      `Mode: ${params.mode}`,
      params.context ? `Context: ${params.context}` : "",
      params.code ? `Code:\n\`\`\`python\n${params.code}\n\`\`\`` : "",
      `Learner prompt: ${params.prompt}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      if (status.provider === "openai" && process.env.OPENAI_API_KEY) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            messages: [
              { role: "system", content: systemMsg },
              { role: "user", content: userMsg },
            ],
            temperature: 0.3,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            return {
              reply: text,
              provider: `openai:${process.env.OPENAI_MODEL || "gpt-4o-mini"}`,
              suggestions: ["Ask for a follow-up interview question", "Request time/space complexity review"],
            };
          }
        }
      } else if (status.provider === "gemini" && process.env.GEMINI_API_KEY) {
        const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemMsg}\n\n${userMsg}` }] }],
            }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            return {
              reply: text,
              provider: `gemini:${model}`,
              suggestions: ["Show a production ETL example", "Quiz me with a harder edge case"],
            };
          }
        }
      } else if (status.provider === "anthropic" && process.env.ANTHROPIC_API_KEY) {
        const model = process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest";
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: 900,
            system: systemMsg,
            messages: [{ role: "user", content: userMsg }],
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { content?: { text?: string }[] };
          const text = data.content?.[0]?.text;
          if (text) {
            return {
              reply: text,
              provider: `anthropic:${model}`,
              suggestions: ["Review my error handling", "Give me a PySpark equivalent"],
            };
          }
        }
      }
    } catch {
      // Fall back cleanly to deterministic mentor if external API fails
    }
  }

  // Deterministic, high-signal engineering mentor fallback (no external API required)
  const code = params.code || "";
  const findings: string[] = [];
  if (code) {
    if (/except\s*:/m.test(code)) {
      findings.push("Avoid bare `except:` — it swallows `KeyboardInterrupt` and hides root causes. Catch specific exceptions like `ValueError` or `KeyError` and log context.");
    }
    if (/for\s+.+\s+in\s+.+:\s*[\s\S]*\.append\(/m.test(code)) {
      findings.push("Consider whether a list comprehension or a generator expression `(x for x in ...)` fits better for readability or lower memory overhead on large datasets.");
    }
    if (/open\(/.test(code) && !/with\s+open\(/.test(code)) {
      findings.push("Always use a context manager (`with open(...) as f:`) so file descriptors are deterministically closed even when exceptions occur.");
    }
    if (/==\s*None|!=\s*None/.test(code)) {
      findings.push("Use `is None` / `is not None` (identity comparison) instead of `== None` per PEP 8 and to avoid overloaded `__eq__` surprises.");
    }
    if (/in\s+list\(/.test(code) || /if\s+\w+\s+in\s+\[/.test(code)) {
      findings.push("Membership checks on lists are O(n). Convert lookup collections to a `set` or `dict` for O(1) average lookup.");
    }
    if (/def\s+\w+\(.*=\s*(\[\]|\{\})/.test(code)) {
      findings.push("Bug alert: mutable default arguments (`=[]` or `={}`) persist across function calls. Default to `None` and initialize inside the function body.");
    }
    if (!/->/.test(code) && /def\s+\w+/.test(code)) {
      findings.push("Production polish: add Python type hints (e.g., `def transform(rows: list[dict]) -> list[dict]:`) for maintainability and static checking with mypy.");
    }
  }

  const lowerQ = params.prompt.toLowerCase();
  let coreReply = "";
  if (params.mode === "review" && code) {
    coreReply = findings.length
      ? `### Automated Code Review\n\n${findings.map((f, i) => `${i + 1}. ${f}`).join("\n\n")}\n\n**Next step:** Re-run with boundary inputs (empty list, \`None\` fields, duplicate keys) and verify O(n) scaling.`
      : "### Automated Code Review\n\nYour code passes static heuristic checks cleanly! No bare `except:`, mutable default args, or unclosed `open()` calls detected.\n\n**To push toward 4+ yr bar:**\n- Add type hints and concise docstrings.\n- Verify edge cases: empty input, `None`/missing keys, invalid types.\n- Ask: *Would this still fit in RAM at 50 million rows?* If not, stream with generators or batch in chunks.";
  } else if (params.mode === "hint") {
    coreReply =
      "### Progressive Hint Strategy\n\n1. **Clarify the contract:** Write down input types, return type, and 2 edge cases (empty input, missing/duplicate values).\n2. **Solve the brute-force shape first:** Get correct output on a 3-row sample.\n3. **Optimize the bottleneck:** Replace nested loops with a `dict`/`set` (O(1) lookup) or stream with a generator.\n\n*Tip:* Print intermediate values on a single record before running the full test harness.";
  } else if (lowerQ.includes("generator") || lowerQ.includes("yield")) {
    coreReply =
      "### Lists vs. Generators (Senior Data Engineer Perspective)\n\n- A **list** materializes every item in RAM immediately (`O(n)` memory). Fast for repeated indexing/sorting.\n- A **generator** (`yield` or `(...)`) computes one item lazily per `next()` call (`O(1)` memory).\n- **In ETL:** Always prefer generators when reading multi-GB files or paginating APIs so your worker never hits an OOM kill. Remember: generators are single-use iterators.";
  } else if (lowerQ.includes("idempoten")) {
    coreReply =
      "### Idempotency in Data Pipelines\n\nAn operation is **idempotent** if running it once vs. running it five times for the same batch produces the exact same target state.\n\n- **Bad:** Blind `INSERT INTO` on retry → duplicates.\n- **Good:** Partition overwrite (`INSERT OVERWRITE`), deterministic primary keys + `UPSERT` (`ON CONFLICT DO UPDATE`), or staged swap tables inside a transaction.";
  } else if (lowerQ.includes("big o") || lowerQ.includes("complexity")) {
    coreReply =
      "### Reading Big O Like a Production Engineer\n\n- `O(1)`: Dict/set lookup by key — your #1 tool for joins and deduplication in Python.\n- `O(n)`: Single pass over rows — ideal for streaming ETL transforms.\n- `O(n log n)`: Sorting (`sorted()` uses Timsort).\n- `O(n^2)`: Nested loops scanning lists — dangerous above 100k rows; refactor using a hash map.";
  } else {
    coreReply =
      `### Mentor Guidance (${params.mode.toUpperCase()})\n\n` +
      (findings.length ? `${findings.map((f) => `- ${f}`).join("\n")}\n\n` : "") +
      "Think through every problem with the **Learn → Code → Debug → Explain → Apply → Test** lens:\n\n" +
      "1. **Contract:** What exact data shape comes in and goes out?\n" +
      "2. **Failure modes:** Nulls, malformed strings, duplicates, network timeouts, partial writes?\n" +
      "3. **Scale:** What breaks when the input grows 1,000x (RAM, CPU, I/O)?\n" +
      "4. **Observability:** What structured log line or metric proves this succeeded in production?\n\n" +
      "*(Built-in offline heuristic mentor active. Configure `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY` on the server to enable live LLM responses.)*";
  }

  return {
    reply: coreReply,
    provider: "built-in-heuristic",
    suggestions: [
      "Review my code for edge cases",
      "Explain generators vs lists",
      "How do I make this ETL idempotent?",
    ],
  };
}
