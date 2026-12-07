---
paths:
  - "**/*.{ts,tsx,js,jsx,html,css}"
  - "package.json"
---

# Use Bun

Default to Bun instead of Node.js, npm, pnpm or yarn.

- `bun <file>` instead of `node` / `ts-node`; `bun test` instead of jest or vitest; `bun install`, `bun run <script>`, `bunx <package>` instead of the npm/yarn/pnpm equivalents.
- Bun loads `.env` automatically; do not add dotenv.
- Prefer Bun APIs: `Bun.serve()`, `Bun.file`, `Bun.$`, `bun:sqlite`, `Bun.sql`, built-in `WebSocket`.
{{BUN_NOTE}}
- Bun API docs: `node_modules/bun-types/docs/**.mdx`.
