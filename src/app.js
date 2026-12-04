import { emptyEvalRow, emptyExample, emptyPayload } from "./model.js";
import { EXAMPLE_CARDS, examplePayload, isExampleId } from "./examples.js";
import { cardToMarkdown, exportCardJson, parseCardImport } from "./exporter.js";
import { validateCard } from "./validator.js";

const STORAGE_KEY = "modelcard-studio-card-v1";
const params = new URLSearchParams(window.location.search);

const $ = (selector) => document.querySelector(selector);
const nodes = {
  form: $("#cardForm"),
  exampleSelect: $("#exampleSelect"),
  importButton: $("#importButton"),
  importFile: $("#importFile"),
  exportJsonButton: $("#exportJsonButton"),
  exportMarkdownButton: $("#exportMarkdownButton"),
  copyMarkdownButton: $("#copyMarkdownButton"),
  resetButton: $("#resetButton"),
  judgeDemoButton: $("#judgeDemoButton"),
  judgeProofCard: $("#judgeProofCard"),
  judgeProofHeadline: $("#judgeProofHeadline"),
  judgeProofDetail: $("#judgeProofDetail"),
  statusLine: $("#statusLine"),
  evalRows: $("#evalRows"),
  addEvalRow: $("#addEvalRow"),
  examplesList: $("#examplesList"),
  addExample: $("#addExample"),
  checklistVersion: $("#checklistVersion"),
  scoreNumber: $("#scoreNumber"),
  scoreFraction: $("#scoreFraction"),
  scoreMeter: $("#scoreMeter"),
  severityCounts: $("#severityCounts"),
  findingsList: $("#findingsList"),
  passingSummary: $("#passingSummary"),
  passingList: $("#passingList"),
  importErrors: $("#importErrors"),
  checklistTab: $("#checklistTab"),
  markdownTab: $("#markdownTab"),
  checklistPanel: $("#checklistPanel"),
  markdownPanel: $("#markdownPanel"),
  markdownPreview: $("#markdownPreview")
};

function getPath(object, path) {
  return path.split(".").reduce((value, key) => value?.[key], object);
}

function setPath(object, path, value) {
  const keys = path.split(".");
  let target = object;
  for (const key of keys.slice(0, -1)) target = target[key];
  target[keys.at(-1)] = value;
}

function parseStoredCard() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const result = parseCardImport(stored);
    return result.ok ? result.payload : null;
  } catch {
    return null;
  }
}

function initialPayload() {
  const requested = params.get("example");
  if (requested && isExampleId(requested)) return examplePayload(requested);
  return parseStoredCard() || examplePayload("clean");
}

let payload = initialPayload();
let validation = validateCard(payload);
let importErrors = [];

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, exportCardJson(payload));
  } catch {
    // Local persistence is a convenience. Editing and export still work without it.
  }
}

function setStatus(message, tone = "") {
  nodes.statusLine.textContent = message;
  nodes.statusLine.className = `statusline${tone ? ` ${tone}` : ""}`;
}

function formatPercent(value) {
  return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1)}%`;
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function validationSummary(result) {
  return `${formatPercent(result.scoring.percent)} coverage, ${result.scoring.passed}/${result.scoring.total} checks passed, ${plural(result.errorCount, "error")}, ${plural(result.warningCount, "warning")}`;
}

function setJudgeProof(headline, detail, tone = "") {
  nodes.judgeProofHeadline.textContent = headline;
  nodes.judgeProofDetail.textContent = detail;
  nodes.judgeProofCard.className = `proof-card${tone ? ` proof-${tone}` : ""}`;
}

function renderStaticFields() {
  for (const element of nodes.form.querySelectorAll("[data-bind]")) {
    element.value = getPath(payload.card, element.dataset.bind) || "";
  }
}

function textInput(value, className, ariaLabel) {
  const input = document.createElement("input");
  input.type = "text";
  input.value = value || "";
  if (className) input.className = className;
  input.setAttribute("aria-label", ariaLabel);
  return input;
}

function renderEvalRows() {
  nodes.evalRows.textContent = "";
  const fragment = document.createDocumentFragment();
  payload.card.evaluation.rows.forEach((row, index) => {
    const tr = document.createElement("tr");
    tr.dataset.index = String(index);
    for (const field of ["dataset", "metric", "value", "slice"]) {
      const td = document.createElement("td");
      const input = textInput(row[field], "", `Evaluation row ${index + 1} ${field}`);
      input.dataset.field = field;
      input.addEventListener("input", () => {
        row[field] = input.value;
        stateChanged();
      });
      td.append(input);
      tr.append(td);
    }

    const baselineCell = document.createElement("td");
    const baseline = document.createElement("input");
    baseline.type = "checkbox";
    baseline.checked = row.baseline === true;
    baseline.setAttribute("aria-label", `Evaluation row ${index + 1} baseline`);
    baseline.addEventListener("change", () => {
      row.baseline = baseline.checked;
      stateChanged();
    });
    baselineCell.append(baseline);
    tr.append(baselineCell);

    const notesCell = document.createElement("td");
    const notes = textInput(row.notes, "", `Evaluation row ${index + 1} notes`);
    notes.dataset.field = "notes";
    notes.addEventListener("input", () => {
      row.notes = notes.value;
      stateChanged();
    });
    notesCell.append(notes);
    tr.append(notesCell);

    const removeCell = document.createElement("td");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "row-remove";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove evaluation row ${index + 1}`);
    remove.addEventListener("click", () => {
      payload.card.evaluation.rows.splice(index, 1);
      if (!payload.card.evaluation.rows.length) payload.card.evaluation.rows.push(emptyEvalRow());
      renderEvalRows();
      stateChanged();
    });
    removeCell.append(remove);
    tr.append(removeCell);
    fragment.append(tr);
  });
  nodes.evalRows.append(fragment);
}

function exampleTextarea(value, ariaLabel) {
  const textarea = document.createElement("textarea");
  textarea.rows = 2;
  textarea.value = value || "";
  textarea.setAttribute("aria-label", ariaLabel);
  return textarea;
}

function renderExamples() {
  nodes.examplesList.textContent = "";
  const fragment = document.createDocumentFragment();
  payload.card.examples.forEach((example, index) => {
    const item = document.createElement("section");
    item.className = "example-item";

    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = `Example ${index + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "row-remove";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove example ${index + 1}`);
    remove.addEventListener("click", () => {
      payload.card.examples.splice(index, 1);
      if (!payload.card.examples.length) payload.card.examples.push(emptyExample());
      renderExamples();
      stateChanged();
    });
    header.append(title, remove);
    item.append(header);

    for (const field of ["input", "output", "notes"]) {
      const label = document.createElement("label");
      label.textContent = field[0].toUpperCase() + field.slice(1);
      const textarea = exampleTextarea(example[field], `Example ${index + 1} ${field}`);
      textarea.addEventListener("input", () => {
        example[field] = textarea.value;
        stateChanged();
      });
      label.append(textarea);
      item.append(label);
    }
    fragment.append(item);
  });
  nodes.examplesList.append(fragment);
}

function renderAll() {
  renderStaticFields();
  renderEvalRows();
  renderExamples();
  validateAndRender();
}

function renderImportErrors() {
  nodes.importErrors.textContent = "";
  if (!importErrors.length) {
    nodes.importErrors.hidden = true;
    return;
  }
  nodes.importErrors.hidden = false;
  const title = document.createElement("strong");
  title.textContent = "Import rejected";
  const list = document.createElement("ul");
  for (const error of importErrors.slice(0, 6)) {
    const item = document.createElement("li");
    item.textContent = `${error.path} ${error.message}`;
    list.append(item);
  }
  nodes.importErrors.append(title, list);
}

function renderFindings() {
  nodes.findingsList.textContent = "";
  if (!validation.findings.length) {
    const empty = document.createElement("p");
    empty.className = "empty-findings";
    empty.textContent = "All checklist rules pass.";
    nodes.findingsList.append(empty);
  } else {
    for (const finding of validation.findings) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `finding ${finding.severity}`;
      button.addEventListener("click", () => focusPath(finding.path));

      const severity = document.createElement("span");
      severity.className = "severity";
      severity.textContent = finding.severity;

      const body = document.createElement("span");
      body.className = "finding-body";
      const rule = document.createElement("span");
      rule.className = "finding-rule";
      rule.textContent = `${finding.ruleId} - ${finding.ruleName}`;
      const message = document.createElement("span");
      message.className = "finding-message";
      message.textContent = finding.message;
      const fix = document.createElement("span");
      fix.className = "finding-fix";
      fix.textContent = `Fix: ${finding.fixHint}`;
      body.append(rule, message, fix);
      button.append(severity, body);
      nodes.findingsList.append(button);
    }
  }

  const passing = validation.rules.filter((rule) => rule.status === "pass");
  nodes.passingSummary.textContent = `Passing rules (${passing.length})`;
  nodes.passingList.textContent = "";
  for (const rule of passing) {
    const item = document.createElement("li");
    const code = document.createElement("code");
    code.textContent = rule.id;
    item.append(code, document.createTextNode(` ${rule.name}`));
    nodes.passingList.append(item);
  }
}

function validateAndRender() {
  validation = validateCard(payload);
  nodes.checklistVersion.textContent = validation.checklistVersion;
  nodes.scoreNumber.textContent = formatPercent(validation.scoring.percent);
  nodes.scoreFraction.textContent = `${validation.scoring.passed}/${validation.scoring.total} checks`;
  nodes.scoreMeter.style.width = `${validation.scoring.percent}%`;
  nodes.scoreMeter.className = validation.scoring.percent === 100 ? "" : validation.scoring.percent >= 60 ? "warn" : "bad";
  nodes.severityCounts.textContent = `${validation.errorCount} error${validation.errorCount === 1 ? "" : "s"}, ${validation.warningCount} warning${validation.warningCount === 1 ? "" : "s"}`;
  renderImportErrors();
  renderFindings();
  nodes.markdownPreview.textContent = cardToMarkdown(payload, validation);
}

function stateChanged() {
  validateAndRender();
  saveState();
}

function focusPath(path) {
  const direct = {
    "model.name": "#modelName",
    "model.version": "#modelVersion",
    "model.license": "#modelLicense",
    "model.contact": "#modelContact",
    "use.intended": "#intendedUse",
    "use.outOfScope": "#outOfScope",
    "data.trainingProvenance": "#trainingProvenance",
    "evaluation.summary": "#evalSummary",
    "evaluation.rows": "#evalRows input",
    limitations: "#limitations",
    ethics: "#ethics"
  };
  let selector = direct[path];
  const rowMatch = path.match(/^evaluation\.rows\[(\d+)\]/);
  if (!selector && rowMatch) selector = `#evalRows tr[data-index="${rowMatch[1]}"] input`;
  const exampleMatch = path.match(/^examples\[(\d+)\]/);
  if (!selector && exampleMatch) selector = `#examplesList .example-item:nth-of-type(${Number(exampleMatch[1]) + 1}) textarea`;
  const target = selector ? document.querySelector(selector) : null;
  if (target) {
    target.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
    if (typeof target.select === "function") target.select();
  }
}

function activateTab(which) {
  const markdown = which === "markdown";
  nodes.checklistTab.setAttribute("aria-selected", String(!markdown));
  nodes.markdownTab.setAttribute("aria-selected", String(markdown));
  nodes.checklistPanel.hidden = markdown;
  nodes.markdownPanel.hidden = !markdown;
}

let judgeDemoRunning = false;
let judgeDemoTimers = [];

function scheduleJudgeStep(delay, step) {
  judgeDemoTimers.push(window.setTimeout(step, delay));
}

function finishJudgeDemo() {
  judgeDemoRunning = false;
  judgeDemoTimers = [];
  nodes.judgeDemoButton.removeAttribute("aria-disabled");
  nodes.judgeDemoButton.textContent = "Run 30s Judge Demo";
}

function failJudgeDemo(error) {
  for (const timer of judgeDemoTimers) window.clearTimeout(timer);
  finishJudgeDemo();
  setJudgeProof("Judge demo could not complete.", error instanceof Error ? error.message : "The local demo run stopped unexpectedly.", "bad");
  setStatus("Judge demo could not complete.", "error");
}

function runJudgeDemo() {
  if (judgeDemoRunning) {
    setJudgeProof("Judge demo is already running.", "The current 30-second local validation sequence will finish before another run can start.", "warn");
    return;
  }
  judgeDemoRunning = true;
  judgeDemoTimers = [];
  nodes.judgeDemoButton.setAttribute("aria-disabled", "true");
  nodes.judgeDemoButton.textContent = "Judge demo running";

  const results = {};
  try {
    activateTab("checklist");
    loadExample("flawed");
    results.flawed = validateCard(payload);
    const firstFinding = results.flawed.findings[0];
    setJudgeProof(
      `Step 1: flawed card computes ${formatPercent(results.flawed.scoring.percent)} coverage`,
      `${validationSummary(results.flawed)}. First finding: ${firstFinding ? `${firstFinding.ruleId} - ${firstFinding.message}` : "none"}.`,
      "bad"
    );
    setStatus("Judge demo running. The flawed synthetic card was re-validated locally.", "ok");
  } catch (error) {
    failJudgeDemo(error);
    return;
  }

  scheduleJudgeStep(8000, () => {
    try {
      const ruleIds = [...new Set(results.flawed.findings.map((finding) => finding.ruleId))].slice(0, 3).join(", ");
      setJudgeProof(
        "Step 2: actionable findings are computed",
        `The engine computed ${plural(results.flawed.findings.length, "finding")}; the right rail lists ${ruleIds}. Every entry carries severity, a field path and a fix hint.`,
        "warn"
      );
      setStatus("Judge demo running. Findings are linked to editable fields.", "ok");
    } catch (error) {
      failJudgeDemo(error);
    }
  });

  scheduleJudgeStep(15000, () => {
    try {
      loadExample("clean");
      results.clean = validateCard(payload);
      setJudgeProof(
        `Step 3: repaired card computes ${formatPercent(results.clean.scoring.percent)} coverage`,
        `${validationSummary(results.clean)}. The score is still checklist coverage, not a quality or safety certification.`,
        results.clean.scoring.percent === 100 ? "good" : "warn"
      );
      setStatus("Judge demo running. The complete synthetic card was re-validated locally.", "ok");
    } catch (error) {
      failJudgeDemo(error);
    }
  });

  scheduleJudgeStep(22000, () => {
    try {
      activateTab("markdown");
      const markdown = cardToMarkdown(payload, results.clean);
      const repeat = cardToMarkdown(payload, results.clean);
      results.markdownBytes = new TextEncoder().encode(markdown).length;
      results.markdownStable = markdown === repeat;
      setJudgeProof(
        "Step 4: export evidence is generated locally",
        `Markdown is ${results.markdownBytes} bytes, includes the validation appendix and is byte-identical on repeat: ${results.markdownStable ? "yes" : "no"}.`,
        results.markdownStable ? "good" : "warn"
      );
      setStatus("Judge demo running. Deterministic Markdown evidence is visible.", "ok");
    } catch (error) {
      failJudgeDemo(error);
    }
  });

  scheduleJudgeStep(30000, () => {
    try {
      loadExample("clean");
      const finalResult = validateCard(payload);
      activateTab("checklist");
      setJudgeProof(
        `Verdict: ${formatPercent(results.flawed.scoring.percent)} to ${formatPercent(finalResult.scoring.percent)} coverage`,
        `The same ${finalResult.scoring.total}-rule engine separated missing evidence from a complete synthetic card in 30 seconds. No network or AI scoring was used.`,
        finalResult.scoring.percent === 100 ? "good" : "warn"
      );
      setStatus("Judge demo complete. The complete example remains loaded for inspection.", "ok");
      finishJudgeDemo();
    } catch (error) {
      failJudgeDemo(error);
    }
  });
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function filenameStem() {
  const name = payload.card.model.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "model-card";
  const version = payload.card.model.version.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return version ? `${name}-${version}` : name;
}

function loadExample(id) {
  payload = examplePayload(id);
  nodes.exampleSelect.value = id;
  importErrors = [];
  renderAll();
  saveState();
  setStatus(`${EXAMPLE_CARDS[id].label} loaded.`, "ok");
}

function bindStaticInputs() {
  for (const element of nodes.form.querySelectorAll("[data-bind]")) {
    element.addEventListener("input", () => {
      setPath(payload.card, element.dataset.bind, element.value);
      stateChanged();
    });
  }
}

nodes.judgeDemoButton.addEventListener("click", runJudgeDemo);

nodes.exampleSelect.value = isExampleId(params.get("example")) ? params.get("example") : "";
nodes.exampleSelect.addEventListener("change", () => {
  if (!isExampleId(nodes.exampleSelect.value)) return;
  loadExample(nodes.exampleSelect.value);
});

nodes.addEvalRow.addEventListener("click", () => {
  payload.card.evaluation.rows.push(emptyEvalRow());
  renderEvalRows();
  stateChanged();
  const inputs = nodes.evalRows.querySelectorAll("tr:last-child input");
  inputs[0]?.focus();
});

nodes.addExample.addEventListener("click", () => {
  payload.card.examples.push(emptyExample());
  renderExamples();
  stateChanged();
  nodes.examplesList.querySelector(".example-item:last-of-type textarea")?.focus();
});

nodes.importButton.addEventListener("click", () => nodes.importFile.click());
nodes.importFile.addEventListener("change", async () => {
  const file = nodes.importFile.files?.[0];
  if (!file) return;
  const text = await file.text();
  const result = parseCardImport(text);
  if (result.ok) {
    payload = result.payload;
    importErrors = [];
    renderAll();
    saveState();
    setStatus(`Imported ${file.name} and re-validated the card.`, "ok");
  } else {
    importErrors = result.errors;
    validateAndRender();
    setStatus(`Import rejected. ${result.errors[0].path} ${result.errors[0].message}`, "error");
  }
  nodes.importFile.value = "";
});

nodes.exportJsonButton.addEventListener("click", () => {
  download(`${filenameStem()}.modelcard.json`, exportCardJson(payload), "application/json");
  setStatus("Deterministic JSON exported.", "ok");
});

nodes.exportMarkdownButton.addEventListener("click", () => {
  download(`${filenameStem()}.modelcard.md`, cardToMarkdown(payload, validation), "text/markdown");
  setStatus("Deterministic Markdown exported.", "ok");
});

nodes.copyMarkdownButton.addEventListener("click", async () => {
  const markdown = cardToMarkdown(payload, validation);
  try {
    await navigator.clipboard.writeText(markdown);
    setStatus("Markdown copied to the clipboard.", "ok");
  } catch {
    const scratch = document.createElement("textarea");
    scratch.value = markdown;
    document.body.append(scratch);
    scratch.select();
    document.execCommand("copy");
    scratch.remove();
    setStatus("Markdown copied to the clipboard.", "ok");
  }
});

nodes.resetButton.addEventListener("click", () => {
  if (!window.confirm("Replace the current card with a blank card?")) return;
  payload = emptyPayload();
  importErrors = [];
  nodes.exampleSelect.value = "";
  renderAll();
  saveState();
  setStatus("Blank card ready.", "ok");
});

nodes.checklistTab.addEventListener("click", () => activateTab("checklist"));
nodes.markdownTab.addEventListener("click", () => activateTab("markdown"));

if (params.get("panel") === "markdown") activateTab("markdown");

bindStaticInputs();
renderAll();
setStatus(isExampleId(params.get("example")) ? `${EXAMPLE_CARDS[params.get("example")].label} loaded.` : "Ready.");

window.__modelcardStudio = {
  getPayload: () => JSON.parse(JSON.stringify(payload)),
  validate: () => validateCard(payload),
  loadExample,
  runJudgeDemo,
  exportJson: () => exportCardJson(payload),
  exportMarkdown: () => cardToMarkdown(payload, validation)
};
