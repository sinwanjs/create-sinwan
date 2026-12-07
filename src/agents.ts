import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import packageJson from "../package.json" with { type: "json" };
import type {
  AgentTool,
  CreateOptions,
  Framework,
  Language,
  PackageManager,
  Template,
} from "./types.ts";
import { TEMPLATES } from "./utils.ts";

export const AGENT_TOOLS: Record<AgentTool, { label: string; hint: string }> = {
  claude: { label: "Claude Code", hint: "CLAUDE.md, .claude/rules/" },
  cursor: { label: "Cursor", hint: ".cursor/rules/" },
};

/** The tools set up when nobody chooses (no terminal, no `--agents`). */
export const DEFAULT_AGENT_TOOLS: readonly AgentTool[] = ["claude"];

export function isAgentTool(value: string): value is AgentTool {
  return value in AGENT_TOOLS;
}

export type AgentToolsParse =
  | { ok: true; tools: AgentTool[] }
  | { ok: false; error: string };

/** Parses `--agents`: a comma-separated list of tools, or `none` for `AGENTS.md` and `agent-notes/` only. */
export function parseAgentTools(value: string): AgentToolsParse {
  const names = value.split(",").map((name) => name.trim());
  if (names.includes("none")) {
    return names.length === 1
      ? { ok: true, tools: [] }
      : { ok: false, error: '"none" cannot be combined with agent tools.' };
  }
  const tools: AgentTool[] = [];
  for (const name of names) {
    if (!isAgentTool(name)) {
      return {
        ok: false,
        error: `Invalid agent tool: ${name || "(empty)"} (${Object.keys(AGENT_TOOLS).join(", ")} or none)`,
      };
    }
    if (!tools.includes(name)) tools.push(name);
  }
  return { ok: true, tools };
}

/** What the agent setup writes, for the CLI output. */
export function describeAgentSetup(tools: readonly AgentTool[]): string {
  const parts = ["AGENTS.md", "agent-notes/"];
  if (tools.includes("claude")) parts.push("CLAUDE.md", ".claude/rules/");
  if (tools.includes("cursor")) parts.push(".cursor/rules/");
  return parts.join(", ");
}

/** The parts of the generated `package.json` the agent files describe. */
export interface ProjectPackage {
  scripts: Record<string, string>;
  /** Names of the dependencies and devDependencies. */
  packages: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads scripts and dependency names from `package.json` text; missing or malformed fields count as empty. */
export function readProjectPackage(text: string): ProjectPackage {
  const data: unknown = JSON.parse(text);
  const json = isRecord(data) ? data : {};
  const scripts: Record<string, string> = {};
  if (isRecord(json.scripts)) {
    for (const [name, command] of Object.entries(json.scripts)) {
      if (typeof command === "string") scripts[name] = command;
    }
  }
  const packages = [json.dependencies, json.devDependencies].flatMap(
    (field) => (isRecord(field) ? Object.keys(field) : []),
  );
  return { scripts, packages };
}

export interface AgentProject extends ProjectPackage {
  projectName: string;
  template: Template;
  language: Language;
  packageManager: PackageManager;
  /** `YYYY-MM-DD`, written into the first agent note. */
  date: string;
  /** sinwan-ui is set up: adds its rules, docs and notes area. */
  ui: boolean;
}

export interface AgentFile {
  /** Path relative to the project root, `/`-separated. */
  path: string;
  content: string;
}

/**
 * Replaces `{{KEY}}` placeholders. A line holding only a placeholder whose
 * value is empty is dropped; a placeholder without a value is an error.
 */
export function fillTemplate(
  text: string,
  values: Readonly<Record<string, string>>,
): string {
  return text
    .split("\n")
    .flatMap((line) => {
      const whole = /^\{\{(\w+)\}\}$/.exec(line)?.[1];
      if (whole !== undefined && values[whole] === "") return [];
      return [
        line.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
          const value = values[key];
          if (value === undefined) {
            throw new Error(`No value for {{${key}}} in an agent template`);
          }
          return value;
        }),
      ];
    })
    .join("\n");
}

const DOC_PACKAGES: readonly { name: string; about: string }[] = [
  {
    name: "sinwan",
    about:
      'components, signals, control flow, hooks, server rendering; read "Start here" first',
  },
  { name: "sinwan-router", about: "routes, links, navigation and router state" },
  {
    name: "sinwan-engine",
    about:
      'the app, routes, handlers, middleware, errors and lifecycle; read "Rules" first',
  },
  {
    name: "bun-plugin-sinwan",
    about: "the Bun plugin that compiles Sinwan JSX (dev server and build)",
  },
  {
    name: "vite-plugin-sinwan",
    about: "the Vite plugin that compiles Sinwan JSX",
  },
];

const SCRIPT_PURPOSE: Readonly<Record<string, string>> = {
  dev: "development server",
  build: "production build into `dist/`",
  start: "runs the production build",
  preview: "serves the production build locally",
  typecheck: "type check",
};

const ROLE: Record<Framework, string> = {
  sinwan:
    "Work as a senior frontend engineer on this Sinwan app: build features and fix bugs at their source — the component, route or style that owns them — with changes that fit the existing code.",
  "sinwan-engine":
    "Work as a senior backend engineer on this sinwan-engine HTTP server: build endpoints and fix bugs in the module, middleware or configuration that owns them, keeping API contracts stable.",
};

const CODE_TITLE: Record<Framework, { title: string; lower: string }> = {
  sinwan: { title: "Writing Sinwan code", lower: "writing Sinwan code" },
  "sinwan-engine": {
    title: "Writing sinwan-engine code",
    lower: "writing sinwan-engine code",
  },
};

const STACK: Record<Template, string> = {
  "bun-sinwan":
    "Sinwan (JSX components on signals) and sinwan-router, served and built by Bun with `bun-plugin-sinwan`; Tailwind CSS v4 through `bun-plugin-tailwind`.",
  "vite-sinwan":
    "Sinwan (JSX components on signals) and sinwan-router, built by Vite with `vite-plugin-sinwan`; Tailwind CSS v4 through `@tailwindcss/vite`.",
  "bun-sinwan-engine":
    "`sinwan-engine`, an HTTP server framework running on Bun.",
};

const CONFIG: Record<Template, Record<Language, string>> = {
  "bun-sinwan": {
    ts: '- `tsconfig.json` — strict TypeScript, `jsxImportSource: "sinwan"`, `@/*` → `./src/*`.',
    js: '- `jsconfig.json` — editor settings (`jsxImportSource: "sinwan"`).',
  },
  "vite-sinwan": {
    ts: '- `tsconfig.json` refers to `tsconfig.app.json` (the app: strict, `jsxImportSource: "sinwan"`, no unused locals or parameters) and `tsconfig.node.json` (the Vite config).',
    js: '- `jsconfig.json` — editor settings (`jsxImportSource: "sinwan"`).',
  },
  "bun-sinwan-engine": {
    ts: "- `tsconfig.json` — strict TypeScript.",
    js: "",
  },
};

const AREAS: Record<Template, readonly (readonly [string, string])[]> = {
  "bun-sinwan": [
    ["pages", "Routes and page content (`src/pages/`, `src/App`)"],
    ["components", "Shared components (`src/components/`)"],
    ["styles", "Tailwind classes, `src/index.css`, assets"],
    ["server", "The dev and production servers and the `/api` routes (`server/`)"],
  ],
  "vite-sinwan": [
    ["pages", "Routes and page content (`src/pages/`, `src/App`)"],
    ["components", "Shared components"],
    ["styles", "Tailwind classes, `src/index.css`, `src/App.css`, assets"],
  ],
  "bun-sinwan-engine": [
    ["routes", "HTTP modules in `src/routes/` and their endpoints"],
    ["middleware", "Middleware, error handling, CORS, logging"],
    ["config", "Environment variables, startup and shutdown (`src/index`)"],
  ],
};

const UI_DOCS: readonly string[] = [
  "- `node_modules/sinwan-ui-core/agents/llms.txt` — behaviour of the sinwan-ui components: overlays, menus, controls, focus, theme (installed by `sinwan-ui init`).",
  "- `src/components/ui/llms.<item>.txt` — the doc of each component added with `sinwan-ui add`, next to its file.",
];

const UI_REMINDER =
  "- Build UI from sinwan-ui first: `bunx sinwan-ui search <query>`, `bunx sinwan-ui add <item>`; read `src/components/ui/llms.<item>.txt` (`AGENTS.md` section 3).";

const UI_AREA = [
  "ui",
  "sinwan-ui components in `src/components/ui/`, the theme (`src/styles/global.css`), `sinwan-ui.json`",
] as const;

const SHARED_AREAS: readonly (readonly [string, string])[] = [
  ["tooling", "Build, dev server, configuration, scripts, agent instructions"],
  ["deps", "Dependency updates and upgrades"],
];

const BUN_NOTE: Record<Template, string> = {
  "bun-sinwan":
    "- Frontend: `Bun.serve()` with HTML imports and `bun --hot` (`server/`); do not add Vite, webpack or Express.",
  "vite-sinwan":
    "- This project bundles with Vite (`vite.config`): keep Vite for dev and build; use Bun to install and run scripts.",
  "bun-sinwan-engine":
    "- HTTP goes through sinwan-engine; do not add Express or another server framework.",
};

/** Reads a fragment from `templates/agents/`. */
export type FragmentReader = (name: string) => Promise<string>;

export const AGENT_TEMPLATE_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../templates/agents",
);

const readFragment: FragmentReader = (name) =>
  readFile(path.join(AGENT_TEMPLATE_DIR, name), "utf-8");

function checks(project: AgentProject): string[] {
  const run = (script: string) => `\`${project.packageManager} run ${script}\``;
  const lines: string[] = [];
  if (project.scripts.typecheck !== undefined) lines.push(run("typecheck"));
  const build = project.scripts.build;
  if (build !== undefined) {
    lines.push(
      /\btsc\b/.test(build)
        ? `${run("build")} (type checks with \`tsc -b\`, then builds)`
        : run("build"),
    );
  }
  return lines;
}

function values(project: AgentProject): Record<string, string> {
  const { template, language, packageManager: pm } = project;
  const framework = TEMPLATES[template].framework;
  const ts = language === "ts";
  const commands = [
    `| \`${pm} install\` | install the dependencies |`,
    ...Object.entries(project.scripts).map(
      ([name, command]) =>
        `| \`${pm} run ${name}\` | \`${command}\`${SCRIPT_PURPOSE[name] ? ` — ${SCRIPT_PURPOSE[name]}` : ""} |`,
    ),
  ];
  const docs = DOC_PACKAGES.filter((pkg) => project.packages.includes(pkg.name)).flatMap(
    (pkg) => [
      `- \`node_modules/${pkg.name}/agents/llms.txt\` — ${pkg.about}.`,
      ...(pkg.name === "sinwan"
        ? ["- `node_modules/sinwan/DIAGNOSTICS.md` — every `SW1xx` / `SW2xx` diagnostic and how to fix it."]
        : []),
    ],
  );
  if (project.ui) docs.push(...UI_DOCS);
  const checkLines = checks(project);
  const codeExtensions =
    framework === "sinwan" ? (ts ? "{ts,tsx,css}" : "{js,jsx,css}") : language;
  return {
    PROJECT_NAME: project.projectName,
    JS: language,
    JSX: ts ? "tsx" : "jsx",
    ROLE: ROLE[framework],
    STACK: `${STACK[template]} ${ts ? "TypeScript (strict)" : "JavaScript, without a type checker"}. Package manager: ${pm}.`,
    COMMANDS: commands.join("\n"),
    CONFIG: CONFIG[template][language],
    DOCS: docs.join("\n"),
    INSTALL: `${pm} install`,
    DEV: `\`${pm} run dev\``,
    CODE_TITLE: CODE_TITLE[framework].title,
    CODE_TITLE_LOWER: CODE_TITLE[framework].lower,
    CODE_GLOB: `src/**/*.${codeExtensions}`,
    MAIN_PACKAGE: framework === "sinwan" ? "sinwan" : "sinwan-engine",
    CHECKS: [
      ...checkLines.map((line) => `- ${line}`),
      ...(ts
        ? []
        : ["- There is no type checker: review the JSDoc and input checks of what you changed (section 4)."]),
    ].join("\n"),
    CHECKS_SHORT: checkLines.map((line) => line.replace(/ \(.*\)$/, "")).join(" and "),
    CACHE:
      framework === "sinwan"
        ? `4. If the app keeps old behaviour after an upgrade or after moving files, delete \`.sinwan/cache.json\` and restart \`${pm} run dev\`.`
        : "",
    UI_REMINDER: project.ui ? UI_REMINDER : "",
    AREAS: [...AREAS[template], ...(project.ui ? [UI_AREA] : []), ...SHARED_AREAS]
      .map(([area, about]) => `| \`${area}/\` | ${about} |`)
      .join("\n"),
    BUN_NOTE: BUN_NOTE[template],
    DATE: project.date,
    CLI_VERSION: packageJson.version,
  };
}

/** The agent files for a project: `AGENTS.md`, `agent-notes/`, and each tool's files. */
export async function renderAgentFiles(
  project: AgentProject,
  tools: readonly AgentTool[],
  read: FragmentReader = readFragment,
): Promise<AgentFile[]> {
  const base = values(project);
  const framework = TEMPLATES[project.template].framework;
  const fill = (text: string) => fillTemplate(text, base);
  const fragment = async (name: string) => fill(await read(name)).trimEnd();
  const all: Record<string, string> = {
    ...base,
    LAYOUT: await fragment(`layout/${project.template}.md`),
    CODE: [
      await fragment(`code/${framework}.md`),
      ...(project.ui ? [await fragment("code/sinwan-ui.md")] : []),
    ].join("\n\n"),
    TYPES: await fragment(`types/${project.language}.md`),
  };
  const render = async (name: string) => fillTemplate(await read(name), all);
  const codeRule = framework === "sinwan" ? "sinwan" : "api";
  const bun = project.packageManager === "bun";

  const files: [string, string][] = [
    ["AGENTS.md", "AGENTS.md"],
    ["agent-notes/README.md", "agent-notes/README.md"],
    ["agent-notes/tooling/agent-instructions.md", "agent-notes/tooling/agent-instructions.md"],
  ];
  if (tools.includes("claude")) {
    files.push(["CLAUDE.md", "claude/CLAUDE.md"]);
    files.push([`.claude/rules/${codeRule}.md`, "claude/rules/code.md"]);
    if (bun) files.push([".claude/rules/bun.md", "claude/rules/bun.md"]);
  }
  if (tools.includes("cursor")) {
    files.push([".cursor/rules/workflow.mdc", "cursor/workflow.mdc"]);
    files.push([`.cursor/rules/${codeRule}.mdc`, "cursor/code.mdc"]);
    if (bun) files.push([".cursor/rules/use-bun.mdc", "cursor/use-bun.mdc"]);
  }
  all.FILES = files.map(([target]) => `\`${target}\``).join(", ");

  return Promise.all(
    files.map(async ([target, source]) => ({
      path: target,
      content: await render(source),
    })),
  );
}

/**
 * Writes the agent files of a scaffolded project (its `package.json` must
 * exist) and returns their paths; nothing when `options.agents` is `null`.
 */
export async function writeAgentFiles(
  options: CreateOptions,
  date: string = new Date().toISOString().slice(0, 10),
): Promise<string[]> {
  const tools = options.agents;
  if (tools === null) return [];
  const pkg = readProjectPackage(
    await readFile(path.join(options.targetDir, "package.json"), "utf-8"),
  );
  const files = await renderAgentFiles(
    {
      ...pkg,
      projectName: options.projectName,
      template: options.template,
      language: options.language,
      packageManager: options.packageManager,
      date,
      ui: options.ui,
    },
    tools,
  );
  for (const file of files) {
    const target = path.join(options.targetDir, file.path);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content, "utf-8");
  }
  return files.map((file) => file.path);
}
