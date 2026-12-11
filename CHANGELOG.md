# Changelog

All notable changes to **create-sinwan** are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/) and create-sinwan adheres to [Semantic Versioning](https://semver.org/).

## [1.2.1] - 2026-12-10

### Fixed

- **The Bun templates built production in development mode.** `build.ts`/`build.js` called `sinwan()`, whose `dev` follows `NODE_ENV`, and `bun run build` does not set it: the bundle got Sinwan's development runtime (dev warnings, larger) and development compiler output. They now call `sinwan({ dev: false })`. The `define` of `process.env.NODE_ENV` only changes the bundled code, not the plugin.
- **`sinwan-plugin.ts`/`.js` comment**: it said the build runs without the cross-file cache; `sinwan()` turns it on by default, which is correct for apps since sinwan-compiler 2.0.2.

## [1.2.0] - 2026-12-07

### Fixed

- **Typecheck with `@clack/prompts` 1.x**: cancelled prompts are narrowed with its `CANCEL_SYMBOL`, so `tsc` passes again after the dependency upgrade.

### Added

- **Coding-agent setup in every new project** (on by default; `--no-agents` to skip). `AGENTS.md` holds the rules for any agent: role and scope, the project's real commands and layout, type safety, clean code, verification (typecheck and build), what to do when Sinwan itself is the problem, and handoff. It does not copy Sinwan's rules. It points to the agent docs that ship with the installed packages (`node_modules/sinwan/agents/llms.txt`, `sinwan-router`, `sinwan-engine`, the bundler plugin, `DIAGNOSTICS.md`), so a project follows Sinwan upgrades. `agent-notes/` is the agents' memory: areas for the template, a note template, an index, and a first note recording the setup.
- **`--agents <tools>`** picks the tool files: `claude` (default: `CLAUDE.md` importing `AGENTS.md`, plus `.claude/rules/`), `cursor` (`.cursor/rules/`), both (`claude,cursor`), or `none` (`AGENTS.md` and `agent-notes/` only). The interactive CLI asks instead. After scaffolding, the CLI prints which files it wrote.
- **Sinwan frontend apps are set up for sinwan-ui components** (`bun-sinwan`, `vite-sinwan`; on by default, `--no-ui` to skip, `--ui` to skip the question). After the install it runs `bunx sinwan-ui@latest init --defaults --yes` (`sinwan-ui.json`, the `@/` alias, `cn`, the theme, `sinwan-ui-core`) and prints `bunx sinwan-ui add button` as the next step; with `--skip-install` it prints the `init` command instead. The interactive CLI asks (default yes). With sinwan-ui, the generated `AGENTS.md` adds the sinwan-ui rules (registry first, the doc next to each component, theme tokens) and points to `node_modules/sinwan-ui-core/agents/llms.txt`. `--ui` with `bun-sinwan-engine` exits 1.
- **Docs for coding agents** ship in the package under `agents/`. `agents/llms.txt` is the index, with one doc per task: the command and its options, the questions asked and the naming rules, the templates, dependency versions, and install/git. The examples in them are tested against the CLI. `create-sinwan --help` ends with their URL (`https://unpkg.com/create-sinwan@<version>/agents/llms.txt`), and the second line of `dist/cli.js` names them.
- `bun run check:agents` checks that every source file, option and template is documented. It runs in CI, before release and in the test suite.

### Changed

- **Generated agent rules follow sinwan-compiler 2.0** (`templates/agents/code/sinwan.md`): a component-body `const` that only reads reactive state (`const total = price.value * qty.value`) is described as live, since compiler 2.0 and bun-plugin-sinwan / vite-plugin-sinwan 2.0 turn it into a getter by default; a `const` that calls your own function is still read once (SW110), and a setup `if` still runs once. New projects get the 2.x plugins because versions are resolved from npm when the project is created.

## [1.1.0] - 2026-10-29

### Changed

- **`bun-sinwan`: `bun start` serves the production build from `dist/`** (TypeScript and JavaScript). It runs the new `server/prod.*`, which serves the `bun run build` output as static files plus the `/api` routes, so the Sinwan and Tailwind plugins no longer compile the app in memory on every start. Run `bun run build` first; without `dist/index.html` the server exits with a message. Unknown paths without a file extension return `index.html` for client-side routes, missing files return 404, and only files inside `dist/` are served (`..`, encoded `%2e%2e`, NUL and malformed escapes return 404 or 400).
- **`bun-sinwan`: `/api/hello` routes move to `server/api.*`**, shared by the dev server (`server/index.*`, now development only) and the production server.
- **`bun-sinwan`: `build` emits absolute asset URLs and splits lazy routes** (`publicPath: "/"`, `splitting: true`), so a deep link such as `/about/team` loads `/chunk-*.js` instead of `/about/chunk-*.js`, and `() => import(...)` routes become separate chunks.
- **`bun-sinwan` READMEs** describe the build-then-start flow, and that static hosts must serve `index.html` for unknown paths.

## [1.0.0] - 2026-10-28

First stable release. The command-line flags (`--template`, `--language`, `--package-manager`, `--target-dir`, `--skip-install`, `--skip-git`, `--force`) are now stable.

### Added

- **Sinwan Engine template**: `bun-sinwan-engine` (TypeScript and JavaScript) scaffolds a Bun HTTP server with `sinwan-engine`, a `users` module under `/users`, a request logger, `.env.example` for `PORT`, and a `bun.build()` production build. It uses bun only.
- **Framework prompt**: the interactive CLI now asks first whether to create a Sinwan (frontend) or Sinwan Engine (server) project, then shows only that framework's templates. The template prompt is skipped when the framework has one template; `--template` skips both prompts.
- **Runs without a terminal**: in CI and scripts the CLI never prompts. It needs a project name and `--template`, defaults the language to `ts` and the package manager to the template's default, and exits with code 1 and a message when something is missing or the target is not empty without `--force`.
- **`bun-sinwan` TypeScript** has a `typecheck` script (`bun check`) and `typescript` in its devDependencies.

### Changed

- **A project name given on the command line sets the directory** without asking for it; the "Target directory" prompt only appears after a typed name.
- **`--force` empties the target directory** (keeping `.git`) instead of writing over it, so stale files from an earlier project no longer stay next to the new ones. The interactive overwrite prompt does the same. A directory containing only `.git` counts as empty.
- **`-p` with a bun-only template is an error** (`-t bun-sinwan -p npm` exits 1); an incompatible manager chosen alongside an interactive template choice falls back to bun with a warning instead of being ignored silently.
- **Exit codes**: cancelling a prompt or declining to overwrite exits 1 (was 0); Ctrl+C while scaffolding or installing exits 130 (the progress spinner used to swallow it and keep running).
- **Next steps** show the install command when the install was skipped, failed, or the package manager was missing, and quote a directory with spaces.
- **Only the template's packages are looked up on npm**, in parallel with a 10-second timeout, before the target directory is created.
- **Packaging**: the CLI ships as a single bundled `dist/cli.js` with no runtime dependencies (`@clack/prompts`, `commander` and `kolorist` are bundled), no longer pulls in `typescript` as a peer dependency (about 23 MB per `npx create-sinwan`), drops the `main`/`module`/`types` fields that pointed at the CLI or at a missing file, declares `engines.node >=18`, and includes this changelog.
- **Template READMEs** use the project name as the title and document every script; `bun-sinwan` explains that `bun run build` is a static frontend export without the `/api` routes, and that the servers read `PORT`. The Vite TypeScript README no longer contains unrelated ESLint boilerplate. `index.html` titles use the project name.
- **`bun-sinwan-engine` reads `PORT`** (falling back to `HTTP_PORT`, then `3030`).
- **Vite and Bun template configs** drop options pointing at files those projects never have (`analyze: ./.sinwan/props.json`, `bunfigPath` in Vite); the Vite TypeScript cache uses `tsconfig.app.json`.

### Fixed

- **Package name**: `package.json` `name` now comes from the project name instead of the directory, so `@acme/web` keeps its scope and `My App` becomes `my-app`; a name that cannot become a valid package name exits with an error. `.` uses the current directory's name.
- **Offline or flaky npm**: one failed or malformed registry reply no longer aborts scaffolding and leaves an empty folder; that dependency is written as `"latest"` and the CLI names it. Registry replies are validated, so a reply without a version can no longer write `^undefined`.
- **JavaScript templates build again**: both now ship a `jsconfig.json` with `jsxImportSource: "sinwan"`, and the Vite template sets `oxc.jsx.importSource: "sinwan"`, so JSX compiles against Sinwan instead of failing with `Could not resolve "react/jsx-runtime"`.
- **Bun templates' navigation**: `NavLink` styles the active link through a `class` function (`({ isActive }) => …`) instead of `activeClass`.
- **`create-sinwan --version`** prints the package version instead of the hard-coded `0.1.0`.

### Security

- **`bun-sinwan` no longer serves project files**: the template's `/src/assets/*` route joined the request path onto the project folder, so `/src/assets/../../.env` (or `package.json`, or server source) could be downloaded from the dev and production servers. The route is removed; Bun already serves the favicon and images as bundled assets.
