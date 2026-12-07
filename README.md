# create-sinwan

Official CLI to scaffold [Sinwan](https://sinwanjs.com) projects.

## Quick start

```bash
# Interactive — prompts for framework, template, language, package manager
bunx create-sinwan
# or: bun create sinwan · npm create sinwan@latest · pnpm create sinwan

# Or scaffold without any prompts
bunx create-sinwan my-app --template bun-sinwan --language ts
```

Requires Node.js 18+ (or Bun) to run the CLI. Without a terminal (CI, scripts) the CLI never prompts: pass a project name and `--template`; the language defaults to `ts` and the package manager to `bun`. A non-empty target directory needs `--force`.

## Templates

The interactive CLI first asks which framework to use, then which of its templates.

| Framework       | Template            | Description                                                                       |
| --------------- | ------------------- | --------------------------------------------------------------------------------- |
| Sinwan          | `bun-sinwan`        | Bun dev server with `bun-plugin-sinwan` and Tailwind CSS powered by `bun.build()` |
| Sinwan          | `vite-sinwan`       | Vite bundler with `vite-plugin-sinwan` and Tailwind CSS                           |
| Sinwan Engine   | `bun-sinwan-engine` | Bun HTTP server with `sinwan-engine`, a users module and `bun.build()`            |

Each template is available in **TypeScript** (`ts`) and **JavaScript** (`js`). The Sinwan demo apps include `sinwan-router` with Home, About, and Contact pages. Sinwan Engine has a single template, so the CLI skips the template prompt; pass `--template bun-sinwan-engine` to skip the framework prompt as well.

### TypeScript vs JavaScript

|                  | TypeScript                                                       | JavaScript                     |
| ---------------- | ---------------------------------------------------------------- | ------------------------------ |
| Source files     | `.ts` / `.tsx`                                                   | `.js` / `.jsx`                 |
| Type checking    | `bun run typecheck` (Bun templates), `tsc -b` in `build` (Vite) | None                           |
| Config           | `tsconfig.json`                                                  | `jsconfig.json` (JSX templates) |
| Dev dependencies | `typescript`, plus `@types/bun` (Bun) or `@types/node` (Vite)    | None extra                     |

```bash
# TypeScript (default)
bunx create-sinwan my-app --template vite-sinwan --language ts

# JavaScript
bunx create-sinwan my-app --template vite-sinwan --language js
```

## Package managers

`vite-sinwan` works with `bun`, `pnpm`, `npm` and `yarn`. The Bun templates (`bun-sinwan`, `bun-sinwan-engine`) run on Bun and use `bun` only: combining one with another `--package-manager` is an error, and an interactive choice falls back to `bun` with a warning.

After scaffolding the CLI installs dependencies if the manager is on PATH; otherwise, or if the install fails, it prints the command to run.

When npm cannot be reached for a dependency's latest version, the CLI writes `"latest"` for that dependency and says which ones.

## Options

```
-V, --version                      output the version number
-t, --template <template>          Template (bun-sinwan, vite-sinwan, bun-sinwan-engine)
-l, --language <language>          Language (ts, js)
-p, --package-manager <manager>    Package manager (bun, pnpm, npm, yarn)
    --target-dir <dir>             Target directory (defaults to project name)
    --skip-install                 Do not install dependencies
    --skip-git                     Do not initialize a git repository
-f, --force                        Remove existing files in the target directory (keeps .git)
    --agents <tools>               Coding-agent setup: claude, cursor (comma-separated) or none (default: claude)
    --no-agents                    Do not write AGENTS.md or other coding-agent files
    --ui                           Set up sinwan-ui components after the install (default for Sinwan frontend templates)
    --no-ui                        Do not set up sinwan-ui
-h, --help                         display help for command
```

## sinwan-ui components

For `bun-sinwan` and `vite-sinwan`, create-sinwan sets the app up for [sinwan-ui](https://github.com/sinwanjs/sinwan-ui-registry) right after the install, by running `bunx sinwan-ui@latest init --defaults --yes`: `sinwan-ui.json`, the `@/` alias, the `cn` helper, the theme stylesheet and `sinwan-ui-core`. Then add components with `bunx sinwan-ui add button`. The sinwan-ui CLI runs on Bun, so Bun must be installed whatever the package manager. It is on by default (the interactive CLI asks, default yes); pass `--no-ui` to skip it.

## Coding agents

Every new project gets instructions for coding agents unless you pass `--no-agents`:

- `AGENTS.md` — the rules for any agent (Codex, Cursor, Copilot, Claude Code, …): role and scope, the project's commands and layout, type safety, clean code, verification (typecheck and build) and handoff. Instead of copying Sinwan's rules, it points to the docs that ship with the installed packages (`node_modules/sinwan/agents/llms.txt`, `node_modules/sinwan-engine/agents/llms.txt`, …), so they stay current when you upgrade.
- `agent-notes/` — the agents' memory: one note per change, searched before each task.
- `--agents claude` (default): `CLAUDE.md` (imports `AGENTS.md`) and `.claude/rules/`. `--agents cursor`: `.cursor/rules/`. `--agents claude,cursor` for both, `--agents none` for `AGENTS.md` and `agent-notes/` only.

The interactive CLI asks instead. Edit `AGENTS.md` to add your project's own rules.

### Examples

```bash
# Ask for everything except the name
bunx create-sinwan my-app

# Scaffold into the current directory (name taken from the directory)
bunx create-sinwan . -t bun-sinwan-engine

# Scaffold a Vite + JavaScript project
bunx create-sinwan my-app -t vite-sinwan -l js

# Scaffold into a specific directory, skip install & git
bunx create-sinwan my-app -t bun-sinwan -l ts --target-dir ./projects/my-app --skip-install --skip-git

# Replace the contents of an existing directory
bunx create-sinwan my-app -t vite-sinwan -l js -f

# Sinwan Engine server in JavaScript
bunx create-sinwan my-api -t bun-sinwan-engine -l js
```

## Development

```bash
bun install
bun run dev
bun run build
bun run test

# Also check every version placeholder against the live npm registry
CREATE_SINWAN_LIVE_NPM=1 bun run test
```

The CLI is bundled to `dist/cli.js` and exposed via the `create-sinwan` bin, so it works with `bunx create-sinwan` and `npm create sinwan`.
