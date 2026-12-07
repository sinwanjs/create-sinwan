# {{PROJECT_NAME}} — agent instructions

This file is the shared guide for every coding agent working in this project (Claude Code, Cursor, Codex, Copilot, …). Tool-specific files point here; keep rules in this file only. These instructions do not override system instructions, tool permissions, or explicit user limits.

## Role and scope

{{ROLE}}

- Read the user's request first. Open files and terminal history are context, not permission to change unrelated code.
- For reviews and planning requests, investigate and propose; do not implement until asked.
- Keep changes small and focused on the request. Preserve the user's uncommitted work: do not revert, rename or reformat unrelated files.
- Ask before adding a dependency, changing project configuration, or breaking a public contract.

## Stack and commands

{{STACK}}

| Command | Runs |
| --- | --- |
{{COMMANDS}}

Run commands from the project root.

## Project layout

{{LAYOUT}}

## 1. Before you start

1. Search `agent-notes/` for the symptom, error message, page, module and file names (`grep -rni`). Read every matching note (section 9).
2. Identify the files that own the behaviour and read them, their neighbours and existing conventions before choosing an approach.
3. Reproduce a bug before changing code. For UI bugs, test the interaction that triggers it, not only the first render.

## 2. Sinwan docs in `node_modules`

Sinwan looks like other frameworks but behaves differently. Its packages ship docs for coding agents that match the installed version. Read them before writing code, and trust them over memory or habits from React, Express or other frameworks:

{{DOCS}}
- Any other Sinwan package you add (`sinway`, `sinwan-ui-core`, `sinwan-i18n`, …) ships its docs at `node_modules/<package>/agents/llms.txt`. Each `dist/*.d.ts` of a Sinwan package names its doc in its first line.
- If `node_modules` is missing, run `{{INSTALL}}` first.

## 3. {{CODE_TITLE}}

{{CODE}}

## 4. Type safety

{{TYPES}}

## 5. Implementation and clean code

- Follow the existing language, formatting, naming and error-handling conventions. Check the installed dependencies before introducing a library.
- Prefer the smallest coherent change. Share repeated logic when it helps; avoid speculative abstractions, dead code and unrelated cleanup.
- Keep responsibilities focused: one component, module or function per job.
- Do not add explanatory comments as a substitute for clear code. Keep existing comments unless asked.
- Remove temporary logs and diagnostics before handing off. Never log secrets.

## 6. Verification

A change is done when these pass:

{{CHECKS}}

Then check the original interaction or request in the running app ({{DEV}}) and say how you verified it: automated check, real browser or terminal, or the user's confirmation. Read the output; a command that prints nothing is not proof that it ran. Do not weaken or skip a check to make it pass.

## 7. When Sinwan itself is the problem

1. Confirm what the app actually loads: the version in `node_modules/<package>/package.json`, and that version's docs (`## Pitfalls` often notes "Before x.y.z" behaviour).
2. Reduce the problem to a minimal reproduction in this project. Check whether a newer release fixes it (`npm view <package> version`).
3. Never edit files in `node_modules` and do not add global workarounds. Report it at `https://github.com/sinwanjs/<package>/issues` with the version and the reproduction, and record it in `agent-notes/` (section 9).
{{CACHE}}

## 8. Safety and handoff

- Never commit, push, publish or deploy unless the user asks in that message.
- Ask before destructive operations (deleting files, resetting state, stopping processes you did not start).
- Do not expose secrets in code, logs, tests or notes. Keep them in an environment file that `.gitignore` excludes; check `.gitignore` before creating one.
- At handoff, summarise what changed and why, the files touched, the checks run and their results, and anything left for the user.

## 9. Agent notes (`agent-notes/`)

`agent-notes/` is the project's memory for agents: what was done, why, and what not to redo. Every change or fix gets a note: features, bug fixes, refactors, dependency updates, configuration and tooling. A task is not complete until its note is written or updated.

- Notes live at `agent-notes/<area>/<short-kebab-title>.md`, one per distinct change. The areas, the note template and the index are in `agent-notes/README.md`.
- Update a matching note instead of creating a duplicate: add a dated entry under the relevant heading.
- A `fixed` note is evidence to verify, not proof: check the code it names before relying on it.
- Statuses: `in-progress` (work or verification incomplete), `fixed` (implemented and section 6 passes), `regression` (a fixed behaviour is back), `wontfix` (the user's explicit decision, with the reason).
- Use repository-relative paths, exact commands and results. No secrets.
- Keep the index in `agent-notes/README.md` in sync: one line per note.
- Changes to these instructions (`AGENTS.md`, `CLAUDE.md`, `.claude/`, `.cursor/`) are recorded in `agent-notes/tooling/agent-instructions.md`.
