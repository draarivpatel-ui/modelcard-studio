import { canonicalize, normalizeCard, normalizePayload, stableStringify } from "./model.js";
import { MODELCARD_SCHEMA } from "./schema-document.js";
import { validateAgainstSchema } from "./schema.js";
import { validateCard } from "./validator.js";

function plain(text, fallback = "Not supplied.") {
  const value = String(text || "").trim();
  return value || fallback;
}

function inline(text) {
  return String(text || "")
    .replace(/\r?\n/g, "<br>")
    .replace(/\|/g, "\\|")
    .trim();
}

function headingSafe(text, fallback) {
  return String(text || "").replace(/\s+/g, " ").trim() || fallback;
}

function prose(text) {
  return plain(text).replace(/\r\n/g, "\n");
}

function evalTable(card) {
  const rows = card.evaluation.rows;
  if (!rows.length) return "_No evaluation rows supplied._";
  const lines = [
    "| Dataset | Metric | Value | Slice | Baseline | Notes |",
    "| --- | --- | --- | --- | --- | --- |"
  ];
  for (const row of rows) {
    lines.push(`| ${inline(row.dataset)} | ${inline(row.metric)} | ${inline(row.value)} | ${inline(row.slice)} | ${row.baseline ? "yes" : "no"} | ${inline(row.notes)} |`);
  }
  return lines.join("\n");
}

function examplesMarkdown(card) {
  if (!card.examples.length) return "_No examples supplied._";
  return card.examples.map((example, index) => [
    `### Example ${index + 1}`,
    "",
    `Input: ${plain(example.input)}`,
    "",
    `Output: ${plain(example.output)}`,
    "",
    `Notes: ${plain(example.notes)}`
  ].join("\n")).join("\n\n");
}

function validationMarkdown(validation) {
  const lines = [
    `Checklist version: ${validation.checklistVersion}`,
    `Coverage: ${validation.scoring.passed}/${validation.scoring.total} checks (${validation.scoring.percent}%)`,
    "",
    "This number is checklist coverage only. It is not a quality, safety, fairness or compliance score.",
    "",
    "| Rule | Severity | Status | Finding and fix |",
    "| --- | --- | --- | --- |"
  ];
  for (const rule of validation.rules) {
    const detail = rule.status === "pass"
      ? "Pass"
      : rule.violations.map((violation) => `${violation.message} Fix: ${violation.fixHint}`).join("<br>");
    lines.push(`| ${inline(rule.id)} | ${rule.severity} | ${rule.status === "pass" ? "pass" : "needs attention"} | ${inline(detail)} |`);
  }
  return lines.join("\n");
}

export function cardToMarkdown(input, validation = validateCard(input)) {
  const payload = normalizePayload(input);
  const card = payload.card;
  return [
    `# Model Card: ${headingSafe(card.model.name, "Untitled model")}`,
    "",
    "## Model details",
    "",
    `- Version: ${plain(card.model.version)}`,
    `- Developer: ${plain(card.model.developer)}`,
    `- License: ${plain(card.model.license)}`,
    `- Contact: ${plain(card.model.contact)}`,
    "",
    "## Intended use",
    "",
    prose(card.use.intended),
    "",
    "## Primary users",
    "",
    prose(card.use.users),
    "",
    "## Out-of-scope use",
    "",
    prose(card.use.outOfScope),
    "",
    "## Training data provenance",
    "",
    prose(card.data.trainingProvenance),
    "",
    "## Preprocessing",
    "",
    prose(card.data.preprocessing),
    "",
    "## Evaluation summary",
    "",
    prose(card.evaluation.summary),
    "",
    "## Evaluation table",
    "",
    evalTable(card),
    "",
    "## Examples",
    "",
    examplesMarkdown(card),
    "",
    "## Limitations",
    "",
    prose(card.limitations),
    "",
    "## Ethical considerations",
    "",
    prose(card.ethics),
    "",
    "## Validation report",
    "",
    validationMarkdown(validation),
    "",
    "Generated deterministically by ModelCard Studio. No timestamp is included.",
    ""
  ].join("\n");
}

export function exportCardJson(input) {
  return stableStringify(normalizePayload(input));
}

export function parseCardImport(text) {
  let data;
  try {
    data = JSON.parse(String(text || ""));
  } catch (error) {
    return { ok: false, errors: [{ path: "$", message: `invalid JSON: ${error.message}` }], payload: null };
  }
  const errors = validateAgainstSchema(data, MODELCARD_SCHEMA);
  if (errors.length) return { ok: false, errors, payload: null };
  const payload = canonicalize(normalizePayload(data));
  return { ok: true, errors: [], payload, card: payload.card };
}

export function canonicalPayload(input) {
  return canonicalize(normalizePayload(input));
}

export function normalizedCard(input) {
  return normalizeCard(input && typeof input === "object" && input.card ? input.card : input);
}
