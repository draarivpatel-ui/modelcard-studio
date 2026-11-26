# ModelCard Studio design system

Mode: Operate. The visitor is editing a compliance document and checking evidence. Familiar controls, strong labels, visible state and deterministic output matter more than decoration.

## World

A calm audit workbench. Light paper, ink text and a teal action color keep the interface close to a document editor. Severity color is reserved for validation state. No mascots, illustrations or theatrical motion.

## Palette

| Token | Value | Job |
| --- | --- | --- |
| `--paper` | `#f4f6f2` | page ground |
| `--surface` | `#fffefa` | editor and validation surfaces |
| `--ink` | `#17211f` | primary text |
| `--muted` | `#596863` | secondary text |
| `--line` | `#d5ddd8` | hairline borders |
| `--teal` | `#0c665c` | primary actions and focus |
| `--teal-deep` | `#084b44` | pressed primary |
| `--red` | `#a73535` | errors |
| `--amber` | `#8a5a00` | warnings |
| `--green` | `#2d6b4f` | passing state |

## Type

One system sans family carries the whole product. Headings use fixed rem steps, compact because this is a tool. Mono is used only for score numbers, rule identifiers and exported Markdown.

## Composition

The title stands alone. A compact toolbar holds examples, import and export actions. The main workspace is a two-pane desk on wide screens: document editor on the left, live validation on the right. The validation rail is sticky and uses tabs for checklist and Markdown preview. Below 980 px the panes stack.

## Controls and states

Inputs look like document fields, with full hairline borders, teal focus rings and clear labels. Buttons use one visual vocabulary. Severity is never color alone; every finding prints `error` or `warning`, the rule name and a fix hint. Passing rules are collapsed behind a details disclosure so failures lead.

## Motion and chrome

Only small state transitions under 180 ms. Keyboard focus is a visible teal ring. Selection and caret use teal. There is no smooth scrolling because video capture must replay deterministic scroll positions.

## Invariants

No eyebrow above the title and no tagline under it. No external fonts or requests. No emoji. No generated images. Validation copy must repeat that coverage is not a quality or safety certification.
