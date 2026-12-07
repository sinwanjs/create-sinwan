import { rm, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { AGENT_DOCS_BANNER, checkCliBundle } from "./scripts/dist-check.ts";

const root = path.resolve(import.meta.dirname ?? __dirname);
const outdir = path.join(root, "dist");
await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

const result = await Bun.build({
  entrypoints: [path.join(root, "src", "index.ts")],
  outdir,
  // The published CLI is invoked by `npx`/`npm create` under Node, so the
  // bundle must be Node-compatible (no `import.meta.require`, no Bun-only
  // built-ins). Target "node" emits a standard ESM bundle that Node can run.
  target: "node",
  format: "esm",
  minify: true,
  sourcemap: "linked",
  splitting: false,
  packages: "bundle",
  banner: AGENT_DOCS_BANNER,
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}

// Rename the output entry to cli.js to match the bin entry.
const bundledPath = path.join(outdir, "index.js");
const entryPath = path.join(outdir, "cli.js");
await rename(bundledPath, entryPath);

// Rename the linked sourcemap to match and fix the sourceMappingURL comment.
const mapPath = path.join(outdir, "index.js.map");
const newMapPath = path.join(outdir, "cli.js.map");
try {
  await rename(mapPath, newMapPath);
  let content = await Bun.file(entryPath).text();
  content = content.replace(
    "sourceMappingURL=index.js.map",
    "sourceMappingURL=cli.js.map",
  );
  await Bun.write(entryPath, content);
} catch {
  // No sourcemap file — nothing to rename.
}

const problems = checkCliBundle(await Bun.file(entryPath).text());
if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}

console.log("✅ Built dist/cli.js");
