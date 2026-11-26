import test from "node:test";
import assert from "node:assert/strict";
import { examplePayload } from "../src/examples.js";
import { detectPii, detectUnqualifiedClaims, metricTermsInText, validateCard } from "../src/validator.js";

function cardWith(mutator) {
  const payload = examplePayload("clean");
  mutator(payload.card);
  return payload.card;
}

function resultFor(card, id) {
  return validateCard(card).rules.find((rule) => rule.id === id);
}

function sized(base, length) {
  return (base + "x".repeat(length)).slice(0, length);
}

test("model-name passes with a non-empty name", () => {
  assert.equal(resultFor(examplePayload("clean").card, "model-name").status, "pass");
});

test("model-name fails when blank", () => {
  const card = cardWith((c) => { c.model.name = ""; });
  assert.equal(resultFor(card, "model-name").status, "fail");
});

test("model-name border whitespace is treated as blank", () => {
  const card = cardWith((c) => { c.model.name = "   "; });
  assert.equal(resultFor(card, "model-name").status, "fail");
});

test("model-version passes with a semantic version", () => {
  assert.equal(resultFor(examplePayload("clean").card, "model-version").status, "pass");
});

test("model-version fails when blank", () => {
  const card = cardWith((c) => { c.model.version = ""; });
  assert.equal(resultFor(card, "model-version").status, "fail");
});

test("model-version border accepts a nonsemantic checkpoint identifier", () => {
  const card = cardWith((c) => { c.model.version = "checkpoint-final"; });
  assert.equal(resultFor(card, "model-version").status, "pass");
});

test("license passes with a named license", () => {
  assert.equal(resultFor(examplePayload("clean").card, "license").status, "pass");
});

test("license fails when blank", () => {
  const card = cardWith((c) => { c.model.license = ""; });
  assert.equal(resultFor(card, "license").status, "fail");
});

test("license border accepts a restriction statement", () => {
  const card = cardWith((c) => { c.model.license = "Restricted research use only"; });
  assert.equal(resultFor(card, "license").status, "pass");
});

test("contact passes with an email", () => {
  const card = cardWith((c) => { c.model.contact = "team@example.com"; });
  assert.equal(resultFor(card, "contact").status, "pass");
});

test("contact fails when blank", () => {
  const card = cardWith((c) => { c.model.contact = ""; });
  assert.equal(resultFor(card, "contact").status, "fail");
});

test("contact border rejects a malformed email", () => {
  const card = cardWith((c) => { c.model.contact = "team@"; });
  assert.equal(resultFor(card, "contact").status, "fail");
});

test("intended-use passes at exactly 30 characters", () => {
  const card = cardWith((c) => { c.use.intended = sized("tag synthetic product photos", 30); });
  assert.equal(card.use.intended.length, 30);
  assert.equal(resultFor(card, "intended-use").status, "pass");
});

test("intended-use fails when blank", () => {
  const card = cardWith((c) => { c.use.intended = ""; });
  assert.equal(resultFor(card, "intended-use").status, "fail");
});

test("intended-use border fails at 29 characters", () => {
  const card = cardWith((c) => { c.use.intended = sized("tag synthetic product photos", 29); });
  assert.equal(resultFor(card, "intended-use").status, "fail");
});

test("out-of-scope-use passes at exactly 20 characters", () => {
  const card = cardWith((c) => { c.use.outOfScope = sized("no medical use", 20); });
  assert.equal(card.use.outOfScope.length, 20);
  assert.equal(resultFor(card, "out-of-scope-use").status, "pass");
});

test("out-of-scope-use fails when blank", () => {
  const card = cardWith((c) => { c.use.outOfScope = ""; });
  assert.equal(resultFor(card, "out-of-scope-use").status, "fail");
});

test("out-of-scope-use border fails at 19 characters", () => {
  const card = cardWith((c) => { c.use.outOfScope = sized("no medical use", 19); });
  assert.equal(resultFor(card, "out-of-scope-use").status, "fail");
});

test("training-provenance passes the clean example", () => {
  assert.equal(resultFor(examplePayload("clean").card, "training-provenance").status, "pass");
});

test("training-provenance fails when blank", () => {
  const card = cardWith((c) => { c.data.trainingProvenance = ""; });
  assert.equal(resultFor(card, "training-provenance").status, "fail");
});

test("training-provenance border passes exactly 60 characters with a source marker", () => {
  const card = cardWith((c) => { c.data.trainingProvenance = sized("source synthetic dataset ", 60); });
  assert.equal(card.data.trainingProvenance.length, 60);
  assert.equal(resultFor(card, "training-provenance").status, "pass");
});

test("training-provenance border fails at 59 characters", () => {
  const card = cardWith((c) => { c.data.trainingProvenance = sized("source synthetic dataset ", 59); });
  assert.equal(resultFor(card, "training-provenance").status, "fail");
});

test("eval-table-present passes with one filled row", () => {
  assert.equal(resultFor(examplePayload("clean").card, "eval-table-present").status, "pass");
});

test("eval-table-present fails with no rows", () => {
  const card = cardWith((c) => { c.evaluation.rows = []; });
  assert.equal(resultFor(card, "eval-table-present").status, "fail");
});

test("eval-table-present border notes-only row counts as a filled row but triggers completeness", () => {
  const card = cardWith((c) => {
    c.evaluation.rows = [{ dataset: "", metric: "", value: "", slice: "", baseline: false, notes: "draft" }];
  });
  assert.equal(resultFor(card, "eval-table-present").status, "pass");
  assert.equal(resultFor(card, "eval-row-completeness").status, "fail");
});

test("eval-row-completeness passes when all rows are complete", () => {
  assert.equal(resultFor(examplePayload("clean").card, "eval-row-completeness").status, "pass");
});

test("eval-row-completeness fails for a missing slice", () => {
  const card = cardWith((c) => { c.evaluation.rows[0].slice = ""; });
  const rule = resultFor(card, "eval-row-completeness");
  assert.equal(rule.status, "fail");
  assert.match(rule.violations[0].message, /missing slice/);
});

test("eval-row-completeness border baseline-only row is not complete", () => {
  const card = cardWith((c) => {
    c.evaluation.rows = [{ dataset: "", metric: "", value: "", slice: "", baseline: true, notes: "" }];
  });
  assert.equal(resultFor(card, "eval-row-completeness").status, "fail");
});

test("eval-baseline-row passes with a complete baseline", () => {
  assert.equal(resultFor(examplePayload("clean").card, "eval-baseline-row").status, "pass");
});

test("eval-baseline-row fails when no row is marked baseline", () => {
  const card = cardWith((c) => { c.evaluation.rows.forEach((row) => { row.baseline = false; }); });
  assert.equal(resultFor(card, "eval-baseline-row").status, "fail");
});

test("eval-baseline-row border incomplete baseline does not count", () => {
  const card = cardWith((c) => {
    c.evaluation.rows = [{ dataset: "Dataset A", metric: "accuracy", value: "", slice: "all", baseline: true, notes: "" }];
  });
  assert.equal(resultFor(card, "eval-baseline-row").status, "fail");
});

test("claimed-metrics-covered passes when prose accuracy is in the table", () => {
  assert.equal(resultFor(examplePayload("clean").card, "claimed-metrics-covered").status, "pass");
});

test("claimed-metrics-covered fails when prose accuracy has no row", () => {
  const card = cardWith((c) => { c.evaluation.rows.forEach((row) => { row.metric = "latency"; }); });
  assert.equal(resultFor(card, "claimed-metrics-covered").status, "fail");
});

test("claimed-metrics-covered border an incomplete accuracy row does not count", () => {
  const card = cardWith((c) => {
    c.evaluation.rows = [{ dataset: "Dataset A", metric: "accuracy", value: "80%", slice: "", baseline: false, notes: "" }];
  });
  assert.equal(resultFor(card, "claimed-metrics-covered").status, "fail");
});

test("limitations-specific passes exactly 80 characters with two concrete signals", () => {
  const text = sized("does not work when inputs shift. ", 80);
  const card = cardWith((c) => { c.limitations = text; });
  assert.equal(text.length, 80);
  assert.equal(resultFor(card, "limitations-specific").status, "pass");
});

test("limitations-specific fails when blank", () => {
  const card = cardWith((c) => { c.limitations = ""; });
  assert.equal(resultFor(card, "limitations-specific").status, "fail");
});

test("limitations-specific border fails at 79 characters even with signals", () => {
  const text = sized("does not work when inputs shift. ", 79);
  const card = cardWith((c) => { c.limitations = text; });
  assert.equal(resultFor(card, "limitations-specific").status, "fail");
});

test("ethical-considerations passes exactly 40 characters", () => {
  const text = sized("privacy and misuse risks", 40);
  const card = cardWith((c) => { c.ethics = text; });
  assert.equal(text.length, 40);
  assert.equal(resultFor(card, "ethical-considerations").status, "pass");
});

test("ethical-considerations fails when blank", () => {
  const card = cardWith((c) => { c.ethics = ""; });
  assert.equal(resultFor(card, "ethical-considerations").status, "fail");
});

test("ethical-considerations border fails at 39 characters", () => {
  const text = sized("privacy and misuse risks", 39);
  const card = cardWith((c) => { c.ethics = text; });
  assert.equal(resultFor(card, "ethical-considerations").status, "fail");
});

test("no-unqualified-sota passes a fully qualified benchmark claim", () => {
  const card = cardWith((c) => {
    c.evaluation.summary = "On SyntheticBench v1, measured in this evaluation, the model is state-of-the-art for the baseline comparison.";
  });
  assert.equal(resultFor(card, "no-unqualified-sota").status, "pass");
});

test("no-unqualified-sota fails a bare state-of-the-art claim", () => {
  const card = cardWith((c) => { c.evaluation.summary = "The model is state-of-the-art."; });
  assert.equal(resultFor(card, "no-unqualified-sota").status, "fail");
});

test("no-unqualified-sota border vague benchmark wording is still unqualified", () => {
  const card = cardWith((c) => { c.evaluation.summary = "The model is state-of-the-art on benchmarks."; });
  assert.equal(resultFor(card, "no-unqualified-sota").status, "fail");
});

test("no-pii-examples passes synthetic text", () => {
  assert.equal(resultFor(examplePayload("clean").card, "no-pii-examples").status, "pass");
});

test("no-pii-examples fails an email address", () => {
  const card = cardWith((c) => { c.examples[0].input = "Contact sasha@example.net"; });
  assert.equal(resultFor(card, "no-pii-examples").status, "fail");
});

test("no-pii-examples border a date does not count as a phone number", () => {
  const card = cardWith((c) => { c.examples[0].input = "The example was frozen on 2026-11-25."; });
  assert.equal(resultFor(card, "no-pii-examples").status, "pass");
});

test("eval-values-numeric passes percentages", () => {
  assert.equal(resultFor(examplePayload("clean").card, "eval-values-numeric").status, "pass");
});

test("eval-values-numeric fails alphabetic values", () => {
  const card = cardWith((c) => { c.evaluation.rows[0].value = "high"; });
  assert.equal(resultFor(card, "eval-values-numeric").status, "fail");
});

test("eval-values-numeric border blank value passes this rule while completeness fails", () => {
  const card = cardWith((c) => { c.evaluation.rows[0].value = ""; });
  assert.equal(resultFor(card, "eval-values-numeric").status, "pass");
  assert.equal(resultFor(card, "eval-row-completeness").status, "fail");
});

test("eval table reports one finding for each incomplete row in order", () => {
  const card = cardWith((c) => {
    c.evaluation.rows = [
      { dataset: "A", metric: "accuracy", value: "80", slice: "", baseline: false, notes: "" },
      { dataset: "", metric: "f1", value: "70", slice: "all", baseline: false, notes: "" }
    ];
  });
  const findings = validateCard(card).findings.filter((finding) => finding.ruleId === "eval-row-completeness");
  assert.equal(findings.length, 2);
  assert.equal(findings[0].path, "evaluation.rows[0]");
  assert.equal(findings[1].path, "evaluation.rows[1]");
});

test("blank evaluation rows are ignored by completeness", () => {
  const card = cardWith((c) => {
    c.evaluation.rows.push({ dataset: "", metric: "", value: "", slice: "", baseline: false, notes: "" });
  });
  assert.equal(resultFor(card, "eval-row-completeness").status, "pass");
});

test("metric term extractor prefers exact multiword terms", () => {
  assert.deepEqual(metricTermsInText("Exact match and F1 improved"), ["exact match", "f1"]);
});

test("banned claim detector accepts named evidence scope", () => {
  assert.equal(detectUnqualifiedClaims("On SyntheticBench v1, measured in this evaluation, the model is state-of-the-art.").length, 0);
});

test("banned claim detector rejects SOTA without context", () => {
  assert.equal(detectUnqualifiedClaims("This checkpoint is SOTA.").length, 1);
});

test("banned claim detector ignores a negated claim", () => {
  assert.equal(detectUnqualifiedClaims("This checkpoint is not state-of-the-art.").length, 0);
});

test("PII detector catches email phone and identifier patterns", () => {
  const hits = detectPii("mail a@example.com, call 415-555-0132, id 123-45-6789");
  assert.deepEqual(hits.map((hit) => hit.type), ["email address", "phone number", "US national identifier"]);
});

test("PII detector does not flag ordinary synthetic text", () => {
  assert.equal(detectPii("invoice 8841 in a synthetic support example").length, 0);
});

test("score math is unweighted rule coverage", () => {
  const card = cardWith((c) => { c.model.name = ""; });
  const validation = validateCard(card);
  assert.equal(validation.scoring.passed, 15);
  assert.equal(validation.scoring.total, 16);
  assert.equal(validation.scoring.percent, 93.8);
  assert.equal(validation.scoring.method, "unweighted checklist coverage");
  assert.equal(validation.scoring.qualityScore, false);
});

test("clean example reaches 100 percent coverage", () => {
  const validation = validateCard(examplePayload("clean"));
  assert.equal(validation.scoring.percent, 100);
  assert.equal(validation.findings.length, 0);
});

test("flawed example produces low coverage and both severities", () => {
  const validation = validateCard(examplePayload("flawed"));
  assert.equal(validation.scoring.percent < 30, true);
  assert.equal(validation.errorCount > 0, true);
  assert.equal(validation.warningCount > 0, true);
});

test("every finding carries rule id severity message path and fix hint", () => {
  const validation = validateCard(examplePayload("flawed"));
  assert.equal(validation.findings.length > 0, true);
  for (const finding of validation.findings) {
    assert.equal(typeof finding.ruleId, "string");
    assert.equal(["error", "warning"].includes(finding.severity), true);
    assert.equal(typeof finding.message, "string");
    assert.equal(typeof finding.path, "string");
    assert.equal(typeof finding.fixHint, "string");
  }
});
