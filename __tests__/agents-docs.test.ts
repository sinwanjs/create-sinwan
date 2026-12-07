import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { TEMPLATE_HEADINGS } from "../scripts/agents-map.ts";
import { agentDocProblems, optionNames, type DocsLayout } from "../scripts/check-agents.ts";
import {
  AGENT_DOCS_BANNER,
  checkCliBundle,
  CLI_SHEBANG,
  scanSpecifiers,
} from "../scripts/dist-check.ts";

describe("agent docs", () => {
  test("every source file, option and template is documented (check:agents)", () => {
    expect(agentDocProblems()).toEqual([]);
  });

  test("the options come from the CLI definition", () => {
    expect(optionNames()).toEqual([
      "version",
      "template",
      "language",
      "package-manager",
      "target-dir",
      "skip-install",
      "skip-git",
      "force",
      "agents",
      "no-agents",
      "ui",
      "no-ui",
    ]);
  });
});

const temps: string[] = [];
afterEach(async () => {
  await Promise.all(temps.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function layout(files: Record<string, string>): Promise<DocsLayout> {
  const root = await mkdtemp(join(tmpdir(), "agents-check-"));
  temps.push(root);
  await mkdir(join(root, "agents"), { recursive: true });
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), content);
  }
  return {
    src: join(root, "src"),
    agents: join(root, "agents"),
    topics: { main: ["a.ts"] },
    options: ["force"],
    templates: ["bun-sinwan"],
  };
}

const GOOD_DOC = `# t\n\n> Sources: src/a.ts\n\n${TEMPLATE_HEADINGS.join("\n\nx\n\n")}\n\ncreate-sinwan app -t bun-sinwan --force\n`;

describe("agentDocProblems", () => {
  test("reports every kind of problem in a broken layout", async () => {
    const docs = await layout({
      "src/a.ts": "",
      "src/nested/extra.ts": "",
      "src/types.d.ts": "",
      "agents/llms.main.txt": "no title\n## Usage\ncreate-sinwan app -t bun-sinwan-engine\n",
      "agents/llms.stale.txt": "# old\n",
      "agents/notes.md": "",
    });
    expect(agentDocProblems({ ...docs, topics: { main: ["a.ts"], other: ["a.ts", "b.ts"] } })).toEqual([
      'src/a.ts is listed by both "main" and "other"',
      'topic "other" lists src/b.ts, which does not exist',
      "src/nested/extra.ts belongs to no topic in scripts/agents-map.ts",
      'agents/llms.main.txt: first line must be the "# " title',
      'agents/llms.main.txt: missing or out-of-order heading "## Purpose"',
      'agents/llms.main.txt: missing or out-of-order heading "## How it works"',
      'agents/llms.main.txt: missing or out-of-order heading "## Examples"',
      'agents/llms.main.txt: missing or out-of-order heading "## Pitfalls"',
      'agents/llms.main.txt: missing or out-of-order heading "## Related"',
      'agents/llms.main.txt: missing "> Sources: …" line',
      "agents/llms.main.txt: the Sources line does not list src/a.ts",
      "missing doc: agents/llms.other.txt",
      "orphan doc: agents/llms.stale.txt has no topic",
      "missing root index: agents/llms.txt",
      'option "--force" is not documented',
      'template "bun-sinwan" has no "-t bun-sinwan" example',
    ]);
  });

  test("a complete layout has no problems; an unlinked doc is reported", async () => {
    const docs = await layout({ "src/a.ts": "", "agents/llms.main.txt": GOOD_DOC, "agents/llms.txt": "# root\n" });
    expect(agentDocProblems(docs)).toEqual(["agents/llms.txt does not link llms.main.txt"]);
    await writeFile(join(docs.agents, "llms.txt"), "# root\n\n- [main](llms.main.txt)\n");
    expect(agentDocProblems(docs)).toEqual([]);
  });
});

describe("checkCliBundle", () => {
  test("accepts a Node bundle with the docs banner that only imports built-ins", () => {
    const code = `${CLI_SHEBANG}\n${AGENT_DOCS_BANNER}\nimport{createRequire as r}from"node:module";import{join}from"path";\n`;
    expect(scanSpecifiers(code.replace(/^#!.*/, ""))).toEqual(["node:module", "path"]);
    expect(checkCliBundle(code)).toEqual([]);
  });

  test("rejects a missing shebang, a missing banner and package imports", () => {
    expect(
      checkCliBundle(
        'import { Command } from "commander";\nimport { $ } from "bun";\nimport { Database } from "bun:sqlite";\n',
      ),
    ).toEqual([
      `cli.js must start with "${CLI_SHEBANG}"`,
      "cli.js must name its agent docs on the second line",
      'cli.js imports "commander"; the CLI may only use Node built-ins',
      'cli.js imports "bun"; the CLI may only use Node built-ins',
      'cli.js imports "bun:sqlite"; the CLI may only use Node built-ins',
    ]);
  });
});
