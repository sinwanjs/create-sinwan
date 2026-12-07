import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import packageJson from "../package.json" with { type: "json" };
import {
  AGENT_TEMPLATE_DIR,
  describeAgentSetup,
  fillTemplate,
  parseAgentTools,
  readProjectPackage,
  renderAgentFiles,
  writeAgentFiles,
  type AgentFile,
  type AgentProject,
} from "../src/agents.ts";
import { scaffoldProject } from "../src/scaffold.ts";
import type { AgentTool, CreateOptions, Language, Template } from "../src/types.ts";
import { TEMPLATES } from "../src/utils.ts";
import type { VersionLookup } from "../src/versions.ts";

const fakeVersions = async (packages: readonly string[]): Promise<VersionLookup> => ({
  versions: Object.fromEntries(packages.map((pkg) => [pkg, "^1.0.0"])),
  failed: [],
});

function templatePackage(template: Template, language: Language) {
  return readProjectPackage(
    readFileSync(
      path.join(AGENT_TEMPLATE_DIR, "..", language, template, "package.json"),
      "utf-8",
    ),
  );
}

function project(template: Template, language: Language, overrides: Partial<AgentProject> = {}): AgentProject {
  return {
    ...templatePackage(template, language),
    projectName: "my-app",
    template,
    language,
    packageManager: "bun",
    date: "2026-12-07",
    ui: false,
    ...overrides,
  };
}

const byPath = (files: AgentFile[]) =>
  Object.fromEntries(files.map((file) => [file.path, file.content]));

describe("parseAgentTools", () => {
  it.each<[string, AgentTool[]]>([
    ["claude", ["claude"]],
    ["claude,cursor", ["claude", "cursor"]],
    [" cursor , claude ,cursor", ["cursor", "claude"]],
    ["none", []],
  ])("parses %p", (value, tools) => {
    expect(parseAgentTools(value)).toEqual({ ok: true, tools });
  });

  it.each([
    ["copilot", "Invalid agent tool: copilot (claude, cursor or none)"],
    ["claude,", "Invalid agent tool: (empty) (claude, cursor or none)"],
    ["none,claude", '"none" cannot be combined with agent tools.'],
  ])("rejects %p", (value, error) => {
    expect(parseAgentTools(value)).toEqual({ ok: false, error });
  });
});

describe("describeAgentSetup", () => {
  it("names the files of each tool", () => {
    expect(describeAgentSetup([])).toBe("AGENTS.md, agent-notes/");
    expect(describeAgentSetup(["cursor"])).toBe("AGENTS.md, agent-notes/, .cursor/rules/");
    expect(describeAgentSetup(["claude", "cursor"])).toBe(
      "AGENTS.md, agent-notes/, CLAUDE.md, .claude/rules/, .cursor/rules/",
    );
  });
});

describe("readProjectPackage", () => {
  it("reads string scripts and dependency names", () => {
    expect(
      readProjectPackage(
        JSON.stringify({
          scripts: { dev: "vite", odd: 1 },
          dependencies: { sinwan: "^2.0.0" },
          devDependencies: { vite: "^7.0.0" },
        }),
      ),
    ).toEqual({ scripts: { dev: "vite" }, packages: ["sinwan", "vite"] });
  });

  it("treats missing or malformed fields as empty", () => {
    const empty = { scripts: {}, packages: [] };
    expect(readProjectPackage("{}")).toEqual(empty);
    expect(readProjectPackage("[]")).toEqual(empty);
    expect(readProjectPackage('{"scripts":[],"dependencies":"x"}')).toEqual(empty);
  });
});

describe("fillTemplate", () => {
  it("replaces placeholders and drops lines left empty", () => {
    expect(fillTemplate("a {{X}} b\n{{EMPTY}}\n{{X}}\nc", { X: "1", EMPTY: "" })).toBe(
      "a 1 b\n1\nc",
    );
  });

  it("rejects a placeholder without a value", () => {
    expect(() => fillTemplate("{{NOPE}}", {})).toThrow(
      "No value for {{NOPE}} in an agent template",
    );
  });
});

describe("renderAgentFiles", () => {
  const combos = (Object.keys(TEMPLATES) as Template[]).flatMap((template) =>
    (["ts", "js"] as const).map((language) => [template, language] as const),
  );

  it.each(combos)("renders %s (%s) with every tool and no placeholder left", async (template, language) => {
    const files = await renderAgentFiles(project(template, language), ["claude", "cursor"]);
    for (const file of files) {
      expect(file.content).not.toContain("{{");
      expect(file.content).not.toMatch(/\n\n\n/);
    }
    const docs = byPath(files);
    const agents = docs["AGENTS.md"]!;
    expect(agents.startsWith("# my-app — agent instructions\n")).toBe(true);
    for (const heading of [
      "## Role and scope",
      "## Stack and commands",
      "## Project layout",
      "## 1. Before you start",
      "## 2. Sinwan docs in `node_modules`",
      "## 4. Type safety",
      "## 5. Implementation and clean code",
      "## 6. Verification",
      "## 7. When Sinwan itself is the problem",
      "## 8. Safety and handoff",
      "## 9. Agent notes (`agent-notes/`)",
    ]) {
      expect(agents).toContain(`\n${heading}\n`);
    }
    for (const [script, command] of Object.entries(project(template, language).scripts)) {
      expect(agents).toContain(`| \`bun run ${script}\` | \`${command}\``);
    }
    expect(agents).toContain(
      language === "ts" ? "TypeScript (strict)." : "JavaScript, without a type checker.",
    );
  });

  it("points a Bun frontend at sinwan, sinwan-router and the Bun plugin", async () => {
    const docs = byPath(await renderAgentFiles(project("bun-sinwan", "ts"), ["claude", "cursor"]));
    const agents = docs["AGENTS.md"]!;
    expect(agents).toContain("- `node_modules/sinwan/agents/llms.txt` — components, signals");
    expect(agents).toContain("- `node_modules/sinwan/DIAGNOSTICS.md`");
    expect(agents).toContain("- `node_modules/sinwan-router/agents/llms.txt`");
    expect(agents).toContain("- `node_modules/bun-plugin-sinwan/agents/llms.txt`");
    expect(agents).not.toContain("node_modules/sinwan-engine/");
    expect(agents).not.toContain("node_modules/vite-plugin-sinwan/");
    expect(agents).toContain("## 3. Writing Sinwan code\n");
    expect(agents).toContain("- `bun run typecheck`\n- `bun run build`\n");
    expect(agents).toContain("delete `.sinwan/cache.json` and restart `bun run dev`");
    expect(agents).toContain("`@/*` → `./src/*`");
    expect(agents).toContain("`server/prod.ts`");
    expect(Object.keys(docs)).toEqual([
      "AGENTS.md",
      "agent-notes/README.md",
      "agent-notes/tooling/agent-instructions.md",
      "CLAUDE.md",
      ".claude/rules/sinwan.md",
      ".claude/rules/bun.md",
      ".cursor/rules/workflow.mdc",
      ".cursor/rules/sinwan.mdc",
      ".cursor/rules/use-bun.mdc",
    ]);
    expect(docs["CLAUDE.md"]).toContain("\n@AGENTS.md\n");
    expect(docs["CLAUDE.md"]).toContain("- `bun run typecheck` and `bun run build` must pass");
    expect(docs[".claude/rules/sinwan.md"]).toContain('  - "src/**/*.{ts,tsx,css}"');
    expect(docs[".claude/rules/bun.md"]).toContain("do not add Vite, webpack or Express");
    expect(docs[".cursor/rules/sinwan.mdc"]).toContain("globs: src/**/*.{ts,tsx,css}");
    expect(docs["agent-notes/README.md"]).toContain("| `server/` |");
    const note = docs["agent-notes/tooling/agent-instructions.md"]!;
    expect(note).toContain("- **Date:** 2026-12-07");
    expect(note).toContain(`- **Related:** create-sinwan ${packageJson.version}`);
    expect(note).toContain("Created `AGENTS.md`, `agent-notes/README.md`");
  });

  it("describes a Vite TypeScript app whose build type checks", async () => {
    const docs = byPath(
      await renderAgentFiles(project("vite-sinwan", "ts", { packageManager: "pnpm" }), ["claude", "cursor"]),
    );
    const agents = docs["AGENTS.md"]!;
    expect(agents).toContain("- `node_modules/vite-plugin-sinwan/agents/llms.txt`");
    expect(agents).toContain("- `pnpm run build` (type checks with `tsc -b`, then builds)\n");
    expect(agents).not.toContain("run typecheck");
    expect(agents).toContain("run `pnpm install` first");
    expect(agents).toContain("Package manager: pnpm.");
    expect(docs["CLAUDE.md"]).toContain("- `pnpm run build` must pass");
    expect(docs[".claude/rules/bun.md"]).toBeUndefined();
    expect(docs[".cursor/rules/use-bun.mdc"]).toBeUndefined();
  });

  it("keeps Vite in the Bun rule of a Vite app installed with bun", async () => {
    const docs = byPath(await renderAgentFiles(project("vite-sinwan", "js"), ["claude"]));
    expect(docs[".claude/rules/bun.md"]).toContain("keep Vite for dev and build");
    expect(docs["AGENTS.md"]).toContain("There is no type checker");
    expect(docs["AGENTS.md"]).toContain("This project is plain JavaScript");
    expect(docs[".claude/rules/sinwan.md"]).toContain('  - "src/**/*.{js,jsx,css}"');
  });

  it("describes a sinwan-engine server", async () => {
    const docs = byPath(await renderAgentFiles(project("bun-sinwan-engine", "ts"), ["claude", "cursor"]));
    const agents = docs["AGENTS.md"]!;
    expect(agents).toContain("senior backend engineer");
    expect(agents).toContain("## 3. Writing sinwan-engine code\n");
    expect(agents).toContain("- `node_modules/sinwan-engine/agents/llms.txt` — the app");
    expect(agents).not.toContain("node_modules/sinwan/agents/");
    expect(agents).not.toContain(".sinwan/cache.json");
    expect(agents).toContain("- `tsconfig.json` — strict TypeScript.");
    expect(docs[".claude/rules/api.md"]).toContain('  - "src/**/*.ts"');
    expect(docs[".cursor/rules/api.mdc"]).toContain("node_modules/sinwan-engine/agents/llms.txt");
    expect(docs["CLAUDE.md"]).toContain("node_modules/sinwan-engine/agents/llms.txt");
    expect(docs["agent-notes/README.md"]).toContain("| `routes/` |");
  });

  it("leaves out the config line of the JavaScript engine template", async () => {
    const agents = byPath(await renderAgentFiles(project("bun-sinwan-engine", "js"), []))["AGENTS.md"]!;
    expect(agents).not.toContain("config.json");
    expect(agents).toContain("- `bun run build`\n- There is no type checker");
  });

  it("adds the sinwan-ui rules, docs and notes area when sinwan-ui is set up", async () => {
    const docs = byPath(
      await renderAgentFiles(project("vite-sinwan", "ts", { ui: true }), ["claude", "cursor"]),
    );
    const agents = docs["AGENTS.md"]!;
    expect(agents).toContain("\n### Components with sinwan-ui\n");
    expect(agents.indexOf("### Components with sinwan-ui")).toBeLessThan(agents.indexOf("## 4. Type safety"));
    expect(agents).toContain("- `node_modules/sinwan-ui-core/agents/llms.txt` — behaviour of the sinwan-ui components");
    expect(agents).toContain("- `src/components/ui/llms.<item>.txt` — the doc of each component");
    expect(docs["agent-notes/README.md"]).toContain("| `ui/` | sinwan-ui components");
    expect(docs["CLAUDE.md"]).toContain("- Build UI from sinwan-ui first:");
    expect(docs[".cursor/rules/sinwan.mdc"]).toContain("- Build UI from sinwan-ui first:");
  });

  it("leaves sinwan-ui out of a project without it", async () => {
    const docs = byPath(await renderAgentFiles(project("vite-sinwan", "ts"), ["claude", "cursor"]));
    expect(docs["AGENTS.md"]).not.toContain("### Components with sinwan-ui");
    expect(docs["AGENTS.md"]).not.toContain("node_modules/sinwan-ui-core/agents/llms.txt` — behaviour");
    expect(docs["agent-notes/README.md"]).not.toContain("| `ui/` |");
    expect(docs["CLAUDE.md"]).not.toContain("Build UI from sinwan-ui");
    expect(docs[".cursor/rules/sinwan.mdc"]).not.toContain("Build UI from sinwan-ui");
  });

  it("writes only AGENTS.md and agent-notes/ without tools", async () => {
    const files = await renderAgentFiles(project("vite-sinwan", "ts"), []);
    expect(files.map((file) => file.path)).toEqual([
      "AGENTS.md",
      "agent-notes/README.md",
      "agent-notes/tooling/agent-instructions.md",
    ]);
  });

  it("uses every fragment in templates/agents", async () => {
    const used = new Set<string>();
    const read = async (name: string) => {
      used.add(name);
      return readFileSync(path.join(AGENT_TEMPLATE_DIR, name), "utf-8");
    };
    for (const template of Object.keys(TEMPLATES) as Template[]) {
      for (const language of ["ts", "js"] as const) {
        await renderAgentFiles(project(template, language), ["claude", "cursor"], read);
        await renderAgentFiles(project(template, language, { ui: true }), ["claude", "cursor"], read);
      }
    }
    const fragments = (readdirSync(AGENT_TEMPLATE_DIR, { recursive: true }) as string[])
      .map((name) => name.split(path.sep).join("/"))
      .filter((name) => /\.(md|mdc)$/.test(name));
    expect([...used].sort()).toEqual(fragments.sort());
  });
});

describe("writeAgentFiles", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "create-sinwan-agents-"));
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  const options = (agents: CreateOptions["agents"]): CreateOptions => ({
    projectName: "shop",
    targetDir: tmpDir,
    template: "bun-sinwan",
    language: "ts",
    packageManager: "bun",
    skipInstall: true,
    skipGit: true,
    force: false,
    agents,
    ui: false,
  });

  it("writes nothing when agents are off", async () => {
    expect(await writeAgentFiles(options(null))).toEqual([]);
  });

  it("is part of scaffolding, next to the template files", async () => {
    await scaffoldProject(options(["claude"]), fakeVersions);

    for (const file of [
      "AGENTS.md",
      "CLAUDE.md",
      ".claude/rules/sinwan.md",
      ".claude/rules/bun.md",
      "agent-notes/README.md",
      "agent-notes/tooling/agent-instructions.md",
    ]) {
      expect(existsSync(path.join(tmpDir, file))).toBe(true);
    }
    expect(existsSync(path.join(tmpDir, ".cursor"))).toBe(false);
    const agents = readFileSync(path.join(tmpDir, "AGENTS.md"), "utf-8");
    expect(agents).toContain("# shop — agent instructions");
    expect(agents).toContain("| `bun run start` | `NODE_ENV=production bun server/prod.ts` — runs the production build |");
    const note = readFileSync(path.join(tmpDir, "agent-notes/tooling/agent-instructions.md"), "utf-8");
    expect(note).toMatch(/- \*\*Date:\*\* \d{4}-\d{2}-\d{2}\n/);
  });
});
