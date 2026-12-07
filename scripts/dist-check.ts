import { isBuiltin } from "node:module";

const JS_SCANNER = new Bun.Transpiler({ loader: "js" });

/** Import specifiers of a JavaScript bundle. */
export function scanSpecifiers(code: string): string[] {
  return JS_SCANNER.scanImports(code).map((entry) => entry.path);
}

/** A Node built-in; Bun's `isBuiltin` also accepts `bun` and `bun:*`, which Node cannot load. */
export function isNodeBuiltin(specifier: string): boolean {
  return isBuiltin(specifier) && specifier !== "bun" && !specifier.startsWith("bun:");
}

export const CLI_SHEBANG = "#!/usr/bin/env node";

/** Second line of `dist/cli.js` (Bun.build `banner`): where coding agents find the docs. */
export const AGENT_DOCS_BANNER =
  "// Agent docs: node_modules/create-sinwan/agents/llms.txt (also `create-sinwan --help`, last line).";

/** The CLI ships as one self-contained file for Node: shebang, docs banner, only Node built-ins. */
export function checkCliBundle(code: string): string[] {
  const problems: string[] = [];
  if (!code.startsWith(`${CLI_SHEBANG}\n`)) problems.push(`cli.js must start with "${CLI_SHEBANG}"`);
  if (!code.startsWith(`${CLI_SHEBANG}\n${AGENT_DOCS_BANNER}\n`)) {
    problems.push("cli.js must name its agent docs on the second line");
  }
  for (const specifier of scanSpecifiers(code.replace(/^#!.*/, ""))) {
    if (!isNodeBuiltin(specifier)) {
      problems.push(`cli.js imports "${specifier}"; the CLI may only use Node built-ins`);
    }
  }
  return problems;
}
