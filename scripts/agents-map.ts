/**
 * Agent docs map for the create-sinwan CLI: one doc per task (not per source
 * file), each owning a set of source files.
 *
 *   agents/llms.<topic>.txt  ↔  the `src/` files listed for that topic
 *
 * `agents/llms.txt` is the root index. Every source file belongs to exactly
 * one topic; a doc's `> Sources:` line lists its files. Shared by
 * `check-agents.ts` (CI, tests, prepublish).
 */

import { join } from "node:path";

export const ROOT = join(import.meta.dir, "..");
export const SRC = join(ROOT, "src");
export const AGENTS = join(ROOT, "agents");

/** Headings every topic doc must have, in this order. */
export const TEMPLATE_HEADINGS: readonly string[] = [
  "## Purpose",
  "## Usage",
  "## How it works",
  "## Examples",
  "## Pitfalls",
  "## Related",
];

/** Topic → the `src/`-relative files it documents. */
export const TOPICS: Readonly<Record<string, readonly string[]>> = {
  cli: ["index.ts", "cli.ts", "types.ts"],
  prompts: ["prompts.ts"],
  templates: ["utils.ts", "scaffold.ts"],
  versions: ["versions.ts"],
  install: ["install.ts"],
  agents: ["agents.ts"],
  ui: ["ui.ts"],
};
