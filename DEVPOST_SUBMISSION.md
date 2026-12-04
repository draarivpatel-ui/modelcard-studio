# ModelCard Studio - Devpost submission

## Elevator pitch

ModelCard Studio is an offline model-card and eval-report builder that turns missing documentation into precise checklist findings, then exports deterministic JSON and Markdown that can be validated again.

## Links

- Live demo: https://aariv.xyz/modelcard-studio/
- Source repository: https://github.com/draarivpatel-ui/modelcard-studio
- Demo video: `video/demo.mp4` in the source repository

## 30-second judge walkthrough

1. Open the live demo and click **Run 30s Judge Demo** above the fold. The button appears beside the problem statement and the live proof card.
2. During the first segment, the app loads the deliberately flawed synthetic card and the real 16-rule validator computes its coverage, error count, warning count and first finding in place.
3. The proof card then calls attention to the actionable rule identifiers before the flow loads the complete synthetic card and re-validates it with the same local engine.
4. In the final segment, the demo generates deterministic Markdown evidence, reports its computed byte size and repeat-render equality, then returns to the checklist verdict. No canned score, network call or AI runtime is involved.

## 60-second judge demo script

1. **0-10 seconds:** Open the live demo. In a fresh browser the **Complete example** is loaded. Point to the editor on the left and the **Requirement checker** on the right showing 100% coverage, 16/16 checks and no findings.
2. **10-20 seconds:** Scroll through the editable sections: Model details, Use and scope, Training data, Evaluation, Examples, and Risk and impact. Explain that validation updates locally as fields change.
3. **20-32 seconds:** Use the **Example** selector to choose **Flawed example**. Coverage drops below 30%, errors and warnings appear, and each finding names the rule id, severity, message and fix. Click a finding to focus the related field.
4. **32-42 seconds:** Inspect the **Evaluation table**. Point out the Dataset, Metric, Value, Slice, Baseline and Notes columns, plus **Add row**. Explain that complete baseline rows and prose metric claims are checked against the table.
5. **42-50 seconds:** Click the **Markdown preview** tab. The preview includes the fixed-order card and validation appendix. Click **Copy Markdown** if clipboard access is available.
6. **50-57 seconds:** Click **Export JSON** or **Export Markdown**. The downloaded file uses the model name and version in its filename, and JSON can be imported again with **Import JSON** for re-validation.
7. **57-60 seconds:** Close with the honest limit printed in the checker: this is checklist coverage only, not a quality, safety, fairness or compliance score.

## Inspiration

Model cards often fail for a simple reason. The author knows what the model does, but forgets a baseline, leaves out a data provenance note, writes a vague limitation or makes a broad performance claim without evidence. ModelCard Studio makes those gaps visible while the card is being written.

## What it does

ModelCard Studio is a two-pane model-card and eval-report builder. The left pane edits model details, intended use, out-of-scope use, training data provenance, evaluation rows, examples, limitations and ethical considerations. The right pane validates every edit live against a pinned 16-rule checklist.

Each finding names the rule, severity and concrete fix. Evaluation rows must include a dataset, metric, value and slice. A complete baseline row is required by the checklist. Metric claims in prose must be backed by the table. The checker also flags vague limitations, unqualified superlative claims and high-risk personal-data patterns in examples.

The completeness number is unweighted checklist coverage only. It is not a quality, safety, fairness or compliance score. The app exports deterministic Markdown and schema-validated JSON, and exported JSON can be imported back into the tool and re-validated.

## How we built it

The app is plain HTML, CSS and browser ES modules. There are no runtime dependencies, accounts, analytics or network calls. The validation engine is shared by the browser and Node tests. JSON Schema validation is implemented locally for the pinned schema subset so the whole tool stays offline.

The JSON writer canonicalizes object keys and omits timestamps. Markdown uses a fixed section order so the same input produces the same file. Three synthetic cards ship with the app, including one deliberately flawed card.

## Challenges

The hardest part was keeping the checker honest. A documentation checklist can look like a safety certification if the language is careless. The score is explicitly unweighted checklist coverage, and the documentation repeats what the heuristics cannot prove.

A second challenge was strict import without breaking editing. Imports must parse as JSON and satisfy the pinned schema. Malformed JSON, missing required properties, additional properties and wrong field types are rejected before editor state changes.

## Accomplishments

- The app works fully offline as a static site.
- The complete example reaches 100% checklist coverage, while the flawed example produces visible errors and warnings.
- Every finding carries a rule id, severity, path, message and fix hint.
- Markdown and JSON exports are deterministic for the same card state.
- Strict import validation protects the editor from malformed files.
- The test suite covers every checklist rule, boundary values, export round-trips, schema synchronization and malformed input.

## What we learned

A useful requirement checker needs precise rules more than clever AI. Simple deterministic checks are easier to test, explain and trust. It is also important to separate documentation coverage from claims about model quality or safety.

## What's next

Planned improvements include custom checklists for different organizations, optional YAML import, richer slice comparison tables and a diff view between two versions of a card. The PII and claim heuristics can also expand while keeping their limits visible.

## AI assistance disclosure

AI coding assistance was used to design, implement, test and document this project. The app itself does not call an AI model at runtime. Its validation is deterministic local JavaScript, and human direction shaped the checklist limits and submission decisions.

## Local verification

Requires Node.js 22 or newer. The exact test command is:

```sh
npm test
```

The package script runs `node --test tests/*.test.mjs`. Additional documented browser checks are `npm run screenshots` and `npm run video:check`; `npm run examples:sync` regenerates the deterministic example files.
