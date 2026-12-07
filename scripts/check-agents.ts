/**
 * Checks the agent docs (`agents/`): every source file belongs to exactly one
 * topic, each topic doc exists with the template headings and a `> Sources:`
 * line listing its files, the root index links every doc, and every option
 * and template of the CLI is named in some doc. `check-agents-main.ts` is the
 * `bun run check:agents` entry.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createProgram } from "../src/cli.ts";
import { TEMPLATES } from "../src/utils.ts";
import { AGENTS, SRC, TEMPLATE_HEADINGS, TOPICS } from "./agents-map.ts";

/** What is checked: the package's own layout by default; tests pass a temporary one. */
export interface DocsLayout {
  src: string;
  agents: string;
  topics: Readonly<Record<string, readonly string[]>>;
  /** Long option names without the leading `--`. */
  options: readonly string[];
  templates: readonly string[];
}

/** The long option names of `create-sinwan`, without the leading `--`. */
export function optionNames(): string[] {
  return createProgram().options.flatMap((option) =>
    option.long ? [option.long.replace(/^--/, "")] : [],
  );
}

export const PACKAGE_LAYOUT: DocsLayout = {
  src: SRC,
  agents: AGENTS,
  topics: TOPICS,
  options: optionNames(),
  templates: Object.keys(TEMPLATES),
};

function sourceFiles(root: string, dir = root): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(root, path);
    return /\.tsx?$/.test(name) && !name.endsWith(".d.ts")
      ? [relative(root, path).split(sep).join("/")]
      : [];
  });
}

function topicProblems(layout: DocsLayout): string[] {
  const problems: string[] = [];
  const owner = new Map<string, string>();
  for (const [topic, files] of Object.entries(layout.topics)) {
    for (const file of files) {
      const previous = owner.get(file);
      if (previous) problems.push(`src/${file} is listed by both "${previous}" and "${topic}"`);
      owner.set(file, topic);
      if (!existsSync(join(layout.src, file))) {
        problems.push(`topic "${topic}" lists src/${file}, which does not exist`);
      }
    }
  }
  for (const file of sourceFiles(layout.src)) {
    if (!owner.has(file)) problems.push(`src/${file} belongs to no topic in scripts/agents-map.ts`);
  }
  return problems;
}

function docProblems(name: string, text: string, files: readonly string[]): string[] {
  const problems: string[] = [];
  if (!text.startsWith("# ")) problems.push(`agents/${name}: first line must be the "# " title`);
  let at = -1;
  for (const heading of TEMPLATE_HEADINGS) {
    const next = text.indexOf(`\n${heading}\n`);
    if (next <= at) problems.push(`agents/${name}: missing or out-of-order heading "${heading}"`);
    at = Math.max(at, next);
  }
  const sources = /^> Sources: (.+)$/m.exec(text)?.[1] ?? "";
  if (!sources) problems.push(`agents/${name}: missing "> Sources: …" line`);
  for (const file of files) {
    if (!sources.includes(`src/${file}`)) {
      problems.push(`agents/${name}: the Sources line does not list src/${file}`);
    }
  }
  return problems;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function agentDocProblems(layout: DocsLayout = PACKAGE_LAYOUT): string[] {
  const problems = topicProblems(layout);
  const texts: string[] = [];
  for (const [topic, files] of Object.entries(layout.topics)) {
    const name = `llms.${topic}.txt`;
    const path = join(layout.agents, name);
    if (!existsSync(path)) {
      problems.push(`missing doc: agents/${name}`);
      continue;
    }
    const text = readFileSync(path, "utf8");
    texts.push(text);
    problems.push(...docProblems(name, text, files));
  }
  for (const name of readdirSync(layout.agents)) {
    const topic = /^llms\.(.+)\.txt$/.exec(name)?.[1];
    if (topic !== undefined && !(topic in layout.topics)) {
      problems.push(`orphan doc: agents/${name} has no topic`);
    }
  }

  const rootIndex = join(layout.agents, "llms.txt");
  if (!existsSync(rootIndex)) {
    problems.push("missing root index: agents/llms.txt");
  } else {
    const index = readFileSync(rootIndex, "utf8");
    texts.push(index);
    for (const topic of Object.keys(layout.topics)) {
      if (!index.includes(`(llms.${topic}.txt)`)) {
        problems.push(`agents/llms.txt does not link llms.${topic}.txt`);
      }
    }
  }

  const all = texts.join("\n");
  for (const option of layout.options) {
    if (!all.includes(`--${option}`)) problems.push(`option "--${option}" is not documented`);
  }
  for (const template of layout.templates) {
    if (!new RegExp(`-t ${escapeRegExp(template)}(?![\\w-])`).test(all)) {
      problems.push(`template "${template}" has no "-t ${template}" example`);
    }
  }
  return problems;
}
