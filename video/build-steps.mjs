#!/usr/bin/env node
// Builds video/steps.json from the measured narration manifest.
import { readFileSync, writeFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("./manifest.json", import.meta.url), "utf8"));
const sentence = (para, sent) => {
  const entry = manifest.sentences.find((one) => one.para === para && one.sent === sent);
  if (!entry) throw new Error(`missing sentence ${para}.${sent}`);
  return Math.max(0, entry.start - 0.08);
};

const steps = [];
const at = (para, sent) => steps.push({ do: "at", s: Number(sentence(para, sent).toFixed(2)) });
const move = (selector, ms = 850) => steps.push({ do: "move", selector, ms });
const click = (selector, ms = 800) => steps.push({ do: "click", selector, ms });
const scrollTo = (selector, ms = 1200, offset = 90) => steps.push({ do: "scrollTo", selector, ms, offset });
const evalJs = (js) => steps.push({ do: "eval", js });

steps.push({ do: "eval", js: "window.scrollTo(0, 0)" });
steps.push({ do: "wait", ms: 250 });

at(0, 0);
move("#modelName", 850);
at(0, 1);
move("#validationTitle", 900);

at(1, 0);
move("#intendedUse", 850);
at(1, 1);
scrollTo("#trainingProvenance", 1100, 130);
move("#trainingProvenance", 750);

at(2, 0);
move("#scoreNumber", 850);
at(2, 1);
click(".passing-rules summary", 750);
scrollTo("h1", 800, 80);

at(3, 0);
steps.push({ do: "select", selector: "#exampleSelect", value: "flawed" });
at(3, 1);
move(".finding.error", 850);

at(4, 0);
scrollTo(".eval-section", 1350, 100);
move("#evalRows input[aria-label='Evaluation row 1 slice']", 850);
at(4, 1);
move(".eval-table th:nth-child(5)", 850);

at(5, 0);
click("#markdownTab", 800);
at(5, 1);
scrollTo("h1", 1200, 80);
move("#exportJsonButton", 800);

at(6, 0);
move("#scoreNumber", 850);
at(6, 1);
evalJs("document.querySelector('.validation-panel').scrollTo({top: 0})");
move("#severityCounts", 800);

const final = Number((manifest.total + 0.1).toFixed(2));
steps.push({ do: "at", s: final });
steps.push({ do: "wait", ms: 250 });

const marks = steps.filter((step) => step.do === "at").map((step) => step.s);
if (marks.some((value, index) => index && value < marks[index - 1])) throw new Error("at marks went backwards");
writeFileSync(new URL("./steps.json", import.meta.url), "[\n" + steps.map((step) => `  ${JSON.stringify(step)}`).join(",\n") + "\n]\n");
console.log(`wrote video/steps.json with final mark ${final}s and narration total ${manifest.total}s`);
