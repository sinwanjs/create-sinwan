# Agent notes

What was changed in {{PROJECT_NAME}}, why, and what not to redo. The rules are in `AGENTS.md` section 9: search here before starting work, and write or update a note for every change.

## Areas

`agent-notes/<area>/<short-kebab-title>.md`, one note per distinct change.

| Area | For |
| --- | --- |
{{AREAS}}

Add an area only when none fits, and list it here.

## Index

One line per note: `- [<title>](<area>/<file>.md) — <status>, <one-line summary>`.

- [Agent instructions](tooling/agent-instructions.md) — fixed, the coding-agent setup created by create-sinwan

## Template

```markdown
# <Short, specific title>

- **Status:** in-progress | fixed | regression | wontfix
- **Area:** <area>
- **Date:** YYYY-MM-DD
- **Related:** <other notes, issues, package versions, or none>

## Request or symptom

<What was asked, or what happened and what was expected.>

## Cause

<The verified cause and where it lives; open hypotheses marked as such.>

## Change

<What changed and why this approach; compatibility impact.>

## Files

<Repository-relative paths.>

## Verification

<Commands and results; how the behaviour was checked (browser, terminal, test, user confirmation).>

## Do not redo

<How to tell the change is present. Reopen on new evidence; do not repeat the change on a matching symptom alone.>
```
