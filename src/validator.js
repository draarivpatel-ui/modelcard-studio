import { normalizeCard } from "./model.js";

export const CHECKLIST_VERSION = "mcs-checklist-1";

export const MINIMUMS = Object.freeze({
  intendedUse: 30,
  outOfScope: 20,
  trainingProvenance: 60,
  limitations: 80,
  ethics: 40
});

const PROVENANCE_MARKERS = [
  "source", "dataset", "licensed", "license", "public", "synthetic", "collected",
  "curated", "version", "dated", "downloaded", "generated", "permission", "consent"
];

export const METRIC_TERMS = Object.freeze([
  "exact match", "error rate", "pass rate", "top-1 accuracy", "top-5 accuracy",
  "accuracy", "precision", "recall", "f1", "auc", "bleu", "rouge", "perplexity",
  "latency", "throughput"
]);

const CLAIM_PATTERN = /(state[-\s]+of[-\s]+the[-\s]+art|\bsota\b|best[-\s]+in[-\s]+class|world[-\s]+class)/gi;

function present(text) {
  return String(text || "").trim().length > 0;
}

function rowHasAny(row) {
  return [row.dataset, row.metric, row.value, row.slice, row.notes].some(present) || row.baseline === true;
}

function rowMissingFields(row) {
  return ["dataset", "metric", "value", "slice"].filter((field) => !present(row[field]));
}

function rowComplete(row) {
  return rowMissingFields(row).length === 0;
}

function normalizeMetric(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function metricTermsInText(text) {
  const haystack = String(text || "").toLowerCase();
  const found = [];
  const sorted = [...METRIC_TERMS].sort((a, b) => b.length - a.length);
  for (const term of sorted) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}([^a-z0-9]|$)`, "i");
    if (re.test(haystack) && !found.some((longer) => longer.includes(term))) found.push(term);
  }
  return found.sort();
}

function metricCovers(rowMetric, term) {
  const row = normalizeMetric(rowMetric);
  const needle = normalizeMetric(term);
  return row.includes(needle) || needle.includes(row);
}

function splitSentences(text) {
  return String(text || "").match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) || [];
}

function claimIsNegated(sentence) {
  const lower = sentence.toLowerCase();
  return lower.includes("not state of the art") || lower.includes("not state-of-the-art")
    || lower.includes("not sota") || lower.includes("not best in class") || lower.includes("not best-in-class")
    || lower.includes("never state of the art") || lower.includes("never state-of-the-art");
}

function claimIsQualified(sentence) {
  const lower = sentence.toLowerCase();
  const evidence = ["measured", "evaluation", "evaluated", "dataset", "benchmark", "baseline", "validation", "test set", "metric", "as of"]
    .some((marker) => lower.includes(marker));
  const scope = /\b(on|among|within|against)\s+[a-z0-9][a-z0-9_.-]*/.test(lower);
  const scopeMatch = sentence.match(/\b(on|among|within|against)\s+([^\s,.;]+)/i);
  const scopeToken = scopeMatch?.[2] || "";
  const genericScope = ["benchmark", "benchmarks", "dataset", "datasets", "evaluation", "results", "tasks", "models"].includes(scopeToken.toLowerCase());
  const namedScope = /^[A-Z][A-Za-z0-9_.-]{1,}$/.test(scopeToken) || /^v\d+(?:\.\d+)*$/i.test(scopeToken);
  return evidence && scope && namedScope && !genericScope;
}

export function detectUnqualifiedClaims(text) {
  const findings = [];
  for (const sentence of splitSentences(text)) {
    const matches = [...sentence.matchAll(CLAIM_PATTERN)];
    for (const match of matches) {
      if (claimIsNegated(sentence) || claimIsQualified(sentence)) continue;
      findings.push({
        phrase: match[0],
        sentence: sentence.trim(),
        reason: "the claim has no named benchmark, evidence context and comparison scope"
      });
    }
  }
  return findings;
}

export function detectPii(text) {
  const source = String(text || "");
  const detectors = [
    ["email address", /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
    ["phone number", /(^|[^\d])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}(?!\d)/],
    ["US national identifier", /\b\d{3}-\d{2}-\d{4}\b/],
    ["long payment or identity number", /(^|\D)(?:\d[ -]?){13,16}(?!\d)/],
    ["IP address", /\b(?:\d{1,3}\.){3}\d{1,3}\b/]
  ];
  const found = [];
  for (const [type, re] of detectors) {
    const match = source.match(re);
    if (match) found.push({ type, sample: match[0].trim() });
  }
  return found;
}

function allCardText(card) {
  const rows = card.evaluation.rows.flatMap((row) => [row.dataset, row.metric, row.value, row.slice, row.notes]);
  const examples = card.examples.flatMap((example) => [example.input, example.output, example.notes]);
  return [
    card.model.name, card.model.version, card.model.developer, card.model.license, card.model.contact,
    card.use.intended, card.use.users, card.use.outOfScope,
    card.data.trainingProvenance, card.data.preprocessing, card.evaluation.summary,
    ...rows, ...examples, card.limitations, card.ethics
  ].join("\n");
}

function contactLooksActionable(contact) {
  const text = String(contact || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
    || /^mailto:[^\s]+$/.test(text)
    || /^https?:\/\/[^\s]+$/.test(text)
    || /^@[A-Za-z0-9_.-]+$/.test(text);
}

function limitationAssessment(text) {
  const value = String(text || "").trim();
  const lower = value.toLowerCase();
  const genericOnly = /^(none|n\/a|unknown|use at your own risk|may make mistakes|it may be wrong)\.?$/.test(lower);
  const signals = [
    /\bwhen\b/, /\bdoes not\b/, /\bcannot\b/, /\bshould not\b/, /\bfails?\b/, /\bbias(?:ed)?\b/,
    /out[-\s]of[-\s]distribution/, /\bsynthetic\b/, /\bsmall\b/, /\benglish\b/, /\bmedical|legal|financial\b/,
    /low[-\s]light/, /\bresolution\b/, /\boutside\b/
  ];
  const signalCount = signals.filter((re) => re.test(lower)).length;
  return {
    length: value.length,
    genericOnly,
    signalCount,
    specificEnough: value.length >= MINIMUMS.limitations && signalCount >= 2 && !genericOnly
  };
}

export const RULES = Object.freeze([
  {
    id: "model-name",
    name: "Model name is present",
    severity: "error",
    fixHint: "Name the exact model or checkpoint being documented.",
    check: (card) => present(card.model.name) ? [] : [{ path: "model.name", message: "Model name is blank." }]
  },
  {
    id: "model-version",
    name: "Model version is present",
    severity: "error",
    fixHint: "Add a version, revision, date or checkpoint identifier.",
    check: (card) => present(card.model.version) ? [] : [{ path: "model.version", message: "Model version is blank." }]
  },
  {
    id: "license",
    name: "License is present",
    severity: "error",
    fixHint: "Name the license or state that redistribution is restricted.",
    check: (card) => present(card.model.license) ? [] : [{ path: "model.license", message: "License is blank." }]
  },
  {
    id: "contact",
    name: "Contact is actionable",
    severity: "warning",
    fixHint: "Add an email, maintainer handle or project contact URL.",
    check: (card) => contactLooksActionable(card.model.contact) ? [] : [{ path: "model.contact", message: "Contact is blank or not an email, handle or URL." }]
  },
  {
    id: "intended-use",
    name: "Intended use is specific",
    severity: "error",
    fixHint: `Describe the task and use case in at least ${MINIMUMS.intendedUse} characters.`,
    check: (card) => card.use.intended.length >= MINIMUMS.intendedUse ? [] : [{ path: "use.intended", message: `Intended use is blank or shorter than ${MINIMUMS.intendedUse} characters.` }]
  },
  {
    id: "out-of-scope-use",
    name: "Out-of-scope use is explicit",
    severity: "error",
    fixHint: `Name uses the model should not serve in at least ${MINIMUMS.outOfScope} characters.`,
    check: (card) => card.use.outOfScope.length >= MINIMUMS.outOfScope ? [] : [{ path: "use.outOfScope", message: `Out-of-scope use is blank or shorter than ${MINIMUMS.outOfScope} characters.` }]
  },
  {
    id: "training-provenance",
    name: "Training data provenance is traceable",
    severity: "error",
    fixHint: "Name the source, collection method, license or consent basis, and version or date where known.",
    check: (card) => {
      const text = card.data.trainingProvenance;
      const lower = text.toLowerCase();
      if (text.length < MINIMUMS.trainingProvenance) {
        return [{ path: "data.trainingProvenance", message: `Training data provenance is blank or shorter than ${MINIMUMS.trainingProvenance} characters.` }];
      }
      if (!PROVENANCE_MARKERS.some((marker) => lower.includes(marker))) {
        return [{ path: "data.trainingProvenance", message: "Provenance text does not name a source, license, collection method, version or date." }];
      }
      return [];
    }
  },
  {
    id: "eval-table-present",
    name: "Evaluation table is present",
    severity: "error",
    fixHint: "Add at least one evaluation row with dataset, metric, value and slice.",
    check: (card) => card.evaluation.rows.some(rowHasAny) ? [] : [{ path: "evaluation.rows", message: "The evaluation table has no filled row." }]
  },
  {
    id: "eval-row-completeness",
    name: "Every evaluation row has dataset, metric, value and slice",
    severity: "error",
    fixHint: "Complete the missing field or remove the row.",
    check: (card) => card.evaluation.rows.flatMap((row, index) => {
      if (!rowHasAny(row)) return [];
      const missing = rowMissingFields(row);
      return missing.length ? [{ path: `evaluation.rows[${index}]`, message: `Evaluation row ${index + 1} is missing ${missing.join(", ")}.` }] : [];
    })
  },
  {
    id: "eval-baseline-row",
    name: "Evaluation includes a complete baseline row",
    severity: "warning",
    fixHint: "Mark a comparison model or simple reference row as baseline and complete its fields.",
    check: (card) => card.evaluation.rows.some((row) => row.baseline === true && rowComplete(row))
      ? []
      : [{ path: "evaluation.rows", message: "No complete row is marked as a baseline." }]
  },
  {
    id: "claimed-metrics-covered",
    name: "Every metric claimed in prose has a complete table row",
    severity: "warning",
    fixHint: "Move the claim into the evaluation table or remove the unsupported prose claim.",
    check: (card) => {
      const terms = metricTermsInText(card.evaluation.summary);
      const completeRows = card.evaluation.rows.filter((row) => rowComplete(row));
      return terms.filter((term) => !completeRows.some((row) => metricCovers(row.metric, term)))
        .map((term) => ({ path: "evaluation.summary", message: `The summary claims ${term}, but no complete table row covers it.` }));
    }
  },
  {
    id: "limitations-specific",
    name: "Limitations are non-empty and specific",
    severity: "error",
    fixHint: `Write at least ${MINIMUMS.limitations} characters naming concrete failure conditions or excluded uses.`,
    check: (card) => {
      const assessment = limitationAssessment(card.limitations);
      return assessment.specificEnough ? [] : [{
        path: "limitations",
        message: `Limitations need concrete failure conditions. Length ${assessment.length}, concrete signals ${assessment.signalCount}.`
      }];
    }
  },
  {
    id: "ethical-considerations",
    name: "Ethical considerations are documented",
    severity: "warning",
    fixHint: `Describe misuse, fairness, privacy or consent considerations in at least ${MINIMUMS.ethics} characters.`,
    check: (card) => card.ethics.length >= MINIMUMS.ethics ? [] : [{ path: "ethics", message: `Ethical considerations are blank or shorter than ${MINIMUMS.ethics} characters.` }]
  },
  {
    id: "no-unqualified-sota",
    name: "No unqualified superlative performance claim",
    severity: "error",
    fixHint: "Remove the claim or qualify it with a named benchmark, evidence context and comparison scope.",
    check: (card) => detectUnqualifiedClaims(allCardText(card)).map((finding) => ({
      path: "card",
      message: `Unqualified claim "${finding.phrase}" appears in "${finding.sentence.slice(0, 120)}".`
    }))
  },
  {
    id: "no-pii-examples",
    name: "Examples contain no detected high-risk personal data",
    severity: "error",
    fixHint: "Replace the personal data with synthetic placeholders before sharing the card.",
    check: (card) => card.examples.flatMap((example, index) => {
      const text = [example.input, example.output, example.notes].join("\n");
      return detectPii(text).map((hit) => ({
        path: `examples[${index}]`,
        message: `Example ${index + 1} contains text resembling a ${hit.type}.`
      }));
    })
  },
  {
    id: "eval-values-numeric",
    name: "Evaluation values include a numeric result",
    severity: "warning",
    fixHint: "Write the measured number and unit, or explain qualitative evidence in the notes instead.",
    check: (card) => card.evaluation.rows.flatMap((row, index) => {
      if (!present(row.value) || /\d/.test(row.value)) return [];
      return [{ path: `evaluation.rows[${index}].value`, message: `Evaluation row ${index + 1} has no digit in its value.` }];
    })
  }
]);

export function validateCard(input) {
  const source = input && typeof input === "object" && input.card ? input.card : input;
  const card = normalizeCard(source);
  const rules = RULES.map((rule) => {
    const violations = rule.check(card).map((violation) => ({
      ruleId: rule.id,
      ruleName: rule.name,
      severity: rule.severity,
      path: violation.path,
      message: violation.message,
      fixHint: rule.fixHint
    }));
    return {
      id: rule.id,
      name: rule.name,
      severity: rule.severity,
      fixHint: rule.fixHint,
      status: violations.length ? "fail" : "pass",
      violations
    };
  });
  const findings = rules.flatMap((rule) => rule.violations);
  const passed = rules.filter((rule) => rule.status === "pass").length;
  const total = rules.length;
  const percent = Math.round((passed / total) * 1000) / 10;
  return {
    checklistVersion: CHECKLIST_VERSION,
    scoring: {
      method: "unweighted checklist coverage",
      passed,
      total,
      percent,
      qualityScore: false
    },
    rules,
    findings,
    errorCount: findings.filter((finding) => finding.severity === "error").length,
    warningCount: findings.filter((finding) => finding.severity === "warning").length
  };
}

export const internals = Object.freeze({ limitationAssessment, rowComplete, rowMissingFields, rowHasAny });
