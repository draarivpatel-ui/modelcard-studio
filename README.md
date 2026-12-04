# ModelCard Studio

ModelCard Studio is an offline model-card and eval-report builder. It helps a student or small team write the parts of a model card that are easy to forget, connect evaluation claims to datasets and slices, and export the result in deterministic formats.

The app is a static HTML, CSS and JavaScript project. It has no package dependencies, no accounts, no analytics and no network calls. All validation runs locally in the browser.

**Live demo:** [https://aariv.xyz/modelcard-studio/](https://aariv.xyz/modelcard-studio/)

**Devpost submission guide:** [DEVPOST_SUBMISSION.md](DEVPOST_SUBMISSION.md)

## Run it

```sh
node scripts/serve.mjs --port=4180
```

Open `http://127.0.0.1:4180/`.

Node 22 or newer is required for the local scripts and tests. The browser application itself uses plain browser ES modules.

## What is included

- A two-pane editor with live validation.
- Three synthetic example cards. One is deliberately flawed.
- A pinned 16-rule checklist with named findings, severity and fix hints.
- Deterministic Markdown export with a validation appendix.
- Deterministic JSON export validated against `schema/modelcard.schema.json`.
- JSON import with schema validation and immediate re-validation.
- Browser screenshots in `docs/`, produced by `scripts/screenshots.mjs` at 1440 by 900 pixels.
- A 74.47-second demo video in `video/demo.mp4`.

![Complete example editor](docs/editor-clean.png)

![Flawed example validation](docs/validation-flawed.png)

![Markdown export preview](docs/markdown-preview.png)

## The completeness score

The score is unweighted checklist coverage.

`passed rules / 16 rules * 100`, rounded to one decimal place.

It is not a model quality score, safety score, fairness score, compliance certification or independent audit. A card can pass every checklist item and still describe a harmful or poorly evaluated model. A card can fail the checklist because documentation is incomplete even when the model itself is strong.

## Rule table

| Rule id | Severity | Pass condition | Fix hint |
| --- | --- | --- | --- |
| `model-name` | error | Model name is non-empty after trimming. | Name the exact model or checkpoint being documented. |
| `model-version` | error | Version is non-empty after trimming. | Add a version, revision, date or checkpoint identifier. |
| `license` | error | License or restriction statement is non-empty. | Name the license or state that redistribution is restricted. |
| `contact` | warning | Contact looks like an email, maintainer handle or URL. | Add an email, maintainer handle or project contact URL. |
| `intended-use` | error | Intended use is at least 30 characters. | Describe the task and use case. |
| `out-of-scope-use` | error | Out-of-scope use is at least 20 characters. | Name uses the model should not serve. |
| `training-provenance` | error | Provenance is at least 60 characters and names a source, license, collection method, version or date. | Name the source, collection method, license or consent basis, and version or date where known. |
| `eval-table-present` | error | At least one evaluation row has content. | Add at least one evaluation row with dataset, metric, value and slice. |
| `eval-row-completeness` | error | Every non-empty row has dataset, metric, value and slice. | Complete the missing field or remove the row. |
| `eval-baseline-row` | warning | At least one complete row is marked as a baseline. | Mark a comparison model or simple reference row as baseline and complete its fields. |
| `claimed-metrics-covered` | warning | Metric terms in the evaluation summary are covered by complete table rows. | Move the claim into the evaluation table or remove the unsupported prose claim. |
| `limitations-specific` | error | Limitations are at least 80 characters, are not a generic one-line answer and contain at least two concrete failure signals. | Name concrete failure conditions or excluded uses. |
| `ethical-considerations` | warning | Ethical considerations are at least 40 characters. | Describe misuse, fairness, privacy or consent considerations. |
| `no-unqualified-sota` | error | Superlative claims are absent or qualified with a named benchmark, evidence context and comparison scope. | Remove the claim or qualify it precisely. |
| `no-pii-examples` | error | Examples do not contain text resembling email addresses, phone numbers, US national identifiers, long payment or identity numbers, or IP addresses. | Replace the personal data with synthetic placeholders before sharing the card. |
| `eval-values-numeric` | warning | Every non-empty evaluation value contains a digit. | Write the measured number and unit, or explain qualitative evidence in the notes instead. |

All 16 rules count equally toward coverage. Warning severity means the item is sometimes context-dependent, not that it is ignored.

## Export and import contract

JSON exports contain only the pinned schema fields. They are stable for the same card state because object keys are emitted in canonical order and no timestamp is included.

Markdown exports use a fixed section order and include the validation report. The same card and validation state produce byte-identical Markdown.

Imports must parse as JSON and satisfy `schema/modelcard.schema.json`. Malformed JSON, missing required properties, additional properties and wrong field types are rejected before the editor state changes.

## Honest limits

- The checklist is a documentation lint. It is not a safety certification.
- The PII scan is a conservative regex heuristic. It catches several high-risk patterns but cannot detect all personal data, names, addresses, images or re-identification risk.
- The superlative-claim detector is also heuristic. It can miss careful misleading claims and can flag phrasing a human would accept.
- Metric-claim coverage recognizes a fixed list of common metric terms. It does not understand every metric or verify that numbers were measured correctly.
- The baseline rule checks documentation structure only. It does not judge whether the baseline is fair or strong.
- The examples are synthetic and are not evidence of performance for any real model.
- The tool does not execute a model, reproduce an evaluation or inspect training data.

## Development

```sh
npm test
npm run examples:sync
npm run screenshots
npm run video:check
```

`npm test` uses the built-in Node test runner and currently runs 88 deterministic tests. There are no dependencies to install. `npm run screenshots` starts a local server and uses an installed Chrome or Chromium binary in headless mode with a fresh temporary profile.

## AI disclosure

This project was designed and implemented with AI coding assistance. The validation logic, examples, tests, documentation and video script were generated or edited with AI help, then checked with deterministic tests and headless-browser captures. The app itself does not use an AI model at runtime.

## License

MIT. See `LICENSE`.
