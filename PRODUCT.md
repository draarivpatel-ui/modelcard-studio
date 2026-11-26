# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS and browser ES modules. Node runs tests, a local server and capture scripts. The application has no package dependencies, no accounts and no network calls.

## Users

Students and small teams writing model cards for class projects, hackathons, research demos and small AI tools. They need a clear requirement checklist more than a hosted governance platform.

## Product purpose

Fill the required parts of a model card, keep evaluation claims tied to datasets and slices, see every failed requirement with a fix hint, export deterministic Markdown and schema-validated JSON, and import that JSON back for another editing pass.

## Constraints

Offline first. All validation runs in the browser tab. The completeness number is checklist coverage only, never a quality, safety or certification score. Example cards are synthetic. PII and claim checks are conservative text heuristics and their limits must be visible.

## Assumptions inferred from the brief

The surface is a task-focused editor rather than a marketing page. The contest judge should understand the editor, the checker and the export loop in under a minute. No user interview was available inside this implementation lane.
