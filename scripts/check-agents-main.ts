/** `bun run check:agents`: prints the problems of the agent docs and exits 1, or a summary. */
import { TOPICS } from "./agents-map.ts";
import { agentDocProblems } from "./check-agents.ts";

const problems = agentDocProblems();
if (problems.length > 0) {
  console.error(`Agent docs are out of date (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
const files = Object.values(TOPICS).reduce((count, list) => count + list.length, 0);
console.log(`Agent docs OK: ${Object.keys(TOPICS).length} docs for ${files} files.`);
