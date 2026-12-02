import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { examplePayload, isExampleId } from "../src/examples.js";
import { canonicalPayload, cardToMarkdown, exportCardJson, parseCardImport } from "../src/exporter.js";
import { MODELCARD_SCHEMA } from "../src/schema-document.js";
import { validateAgainstSchema } from "../src/schema.js";
import { validateCard } from "../src/validator.js";

test("JSON export is deterministic for repeated calls", () => {
  const payload = examplePayload("clean");
  assert.equal(exportCardJson(payload), exportCardJson(payload));
});

test("JSON export has stable schema header", () => {
  const json = JSON.parse(exportCardJson(examplePayload("clean")));
  assert.equal(json.$schema, "./schema/modelcard.schema.json");
  assert.equal(json.schemaVersion, "modelcard-studio/1");
});

test("exported JSON validates against the pinned schema", () => {
  const json = JSON.parse(exportCardJson(examplePayload("clean")));
  assert.deepEqual(validateAgainstSchema(json, MODELCARD_SCHEMA), []);
});

test("JSON round-trip preserves the canonical payload", () => {
  const payload = canonicalPayload(examplePayload("minimal"));
  const result = parseCardImport(exportCardJson(payload));
  assert.equal(result.ok, true);
  assert.deepEqual(result.payload, payload);
});

test("round-trip re-validation of the clean card stays at 100 percent", () => {
  const result = parseCardImport(exportCardJson(examplePayload("clean")));
  assert.equal(validateCard(result.payload).scoring.percent, 100);
});

test("round-trip re-validation of the flawed card preserves findings", () => {
  const before = validateCard(examplePayload("flawed"));
  const result = parseCardImport(exportCardJson(examplePayload("flawed")));
  const after = validateCard(result.payload);
  assert.equal(after.scoring.percent, before.scoring.percent);
  assert.deepEqual(after.findings.map((finding) => finding.ruleId), before.findings.map((finding) => finding.ruleId));
});

test("malformed JSON import is rejected with an invalid JSON error", () => {
  const result = parseCardImport("{not json");
  assert.equal(result.ok, false);
  assert.match(result.errors[0].message, /invalid JSON/);
});

test("missing required import property is rejected", () => {
  const payload = JSON.parse(exportCardJson(examplePayload("clean")));
  delete payload.card.model.name;
  const result = parseCardImport(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.equal(result.errors.some((error) => error.path === "$.card.model.name"), true);
});

test("additional import property is rejected", () => {
  const payload = JSON.parse(exportCardJson(examplePayload("clean")));
  payload.card.model.extra = "unexpected";
  const result = parseCardImport(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.match(result.errors[0].message, /additional property/);
});

test("wrong eval row type is rejected", () => {
  const payload = JSON.parse(exportCardJson(examplePayload("clean")));
  payload.card.evaluation.rows[0].baseline = "yes";
  const result = parseCardImport(JSON.stringify(payload));
  assert.equal(result.ok, false);
  assert.equal(result.errors.some((error) => error.path.includes("baseline")), true);
});

test("wrong schema version is rejected", () => {
  const payload = JSON.parse(exportCardJson(examplePayload("clean")));
  payload.schemaVersion = "other/0";
  const result = parseCardImport(JSON.stringify(payload));
  assert.equal(result.ok, false);
});

test("Markdown export starts with a deterministic model-card heading", () => {
  const markdown = cardToMarkdown(examplePayload("clean"));
  assert.equal(markdown.startsWith("# Model Card: Aster Vision Tagger\n\n## Model details"), true);
});

test("Markdown export contains required section order", () => {
  const markdown = cardToMarkdown(examplePayload("clean"));
  const sections = [
    "## Model details",
    "## Intended use",
    "## Out-of-scope use",
    "## Training data provenance",
    "## Evaluation summary",
    "## Evaluation table",
    "## Examples",
    "## Limitations",
    "## Ethical considerations",
    "## Validation report"
  ];
  const positions = sections.map((section) => markdown.indexOf(section));
  assert.equal(positions.every((position) => position >= 0), true);
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
});

test("Markdown export includes the eval table header", () => {
  const markdown = cardToMarkdown(examplePayload("clean"));
  assert.match(markdown, /\| Dataset \| Metric \| Value \| Slice \| Baseline \| Notes \|/);
});

test("Markdown export includes the baseline row marked yes", () => {
  const markdown = cardToMarkdown(examplePayload("clean"));
  assert.match(markdown, /Reference classifier trained on the same split/);
  assert.match(markdown, /\| yes \|/);
});

test("Markdown export escapes table pipes", () => {
  const payload = examplePayload("clean");
  payload.card.evaluation.rows[0].notes = "left | right";
  const markdown = cardToMarkdown(payload);
  assert.match(markdown, /left \\\| right/);
});

test("Markdown export is deterministic and contains no timestamp", () => {
  const payload = examplePayload("clean");
  const first = cardToMarkdown(payload);
  const second = cardToMarkdown(payload);
  assert.equal(first, second);
  assert.equal(!/Generated at|20\d\d-\d\d-\d\dT/.test(first), true);
});

test("Markdown validation appendix states coverage is not a quality score", () => {
  const markdown = cardToMarkdown(examplePayload("flawed"));
  assert.match(markdown, /checklist coverage only/);
  assert.match(markdown, /not a quality, safety, fairness or compliance score/);
});

test("Markdown validation appendix names failed rule identifiers", () => {
  const markdown = cardToMarkdown(examplePayload("flawed"));
  assert.match(markdown, /no-unqualified-sota/);
  assert.match(markdown, /no-pii-examples/);
});

test("schema document module matches the schema file exactly", () => {
  const fileSchema = JSON.parse(readFileSync(new URL("../schema/modelcard.schema.json", import.meta.url), "utf8"));
  assert.deepEqual(MODELCARD_SCHEMA, fileSchema);
});

test("all three shipped example files match the canonical in-app examples", async () => {
  const { EXAMPLE_CARDS } = await import("../src/examples.js");
  for (const example of Object.values(EXAMPLE_CARDS)) {
    const file = readFileSync(new URL(`../examples/${example.id}.json`, import.meta.url), "utf8");
    assert.equal(file, exportCardJson(example.payload));
  }
});


test("README documents every checklist rule id", async () => {
  const { RULES } = await import("../src/validator.js");
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  for (const rule of RULES) assert.match(readme, new RegExp("`" + rule.id + "`"));
});

test("README and Devpost copy include the AI disclosure and honest score limit", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const devpost = readFileSync(new URL("../DEVPOST.md", import.meta.url), "utf8");
  assert.match(readme, /AI disclosure/);
  assert.match(devpost, /AI disclosure/);
  assert.match(readme, /not a model quality score/);
  assert.match(devpost, /not a quality, safety, fairness or compliance score/);
});

test("example lookup rejects blank and inherited object property names", () => {
  for (const hostile of ["", "constructor", "toString", "__proto__", "hasOwnProperty"]) {
    assert.equal(isExampleId(hostile), false);
    assert.throws(() => examplePayload(hostile), /unknown example/);
  }
  assert.equal(isExampleId("clean"), true);
});
