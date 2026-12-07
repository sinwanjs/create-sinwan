import { isPackageManagerAvailable } from "./install.ts";
import type { Template } from "./types.ts";
import { runCommand, TEMPLATES } from "./utils.ts";

/** `sinwan-ui init` without questions, run through `bun x` (the sinwan-ui CLI needs Bun). */
export const SINWAN_UI_INIT_ARGS: readonly string[] = [
  "x",
  "sinwan-ui@latest",
  "init",
  "--defaults",
  "--yes",
];

/** The same command as a user types it. */
export const SINWAN_UI_INIT_COMMAND = "bunx sinwan-ui@latest init --defaults --yes";

/** sinwan-ui styles Sinwan frontend apps; the server template has no UI. */
export function supportsSinwanUi(template: Template): boolean {
  return TEMPLATES[template].framework === "sinwan";
}

export interface SinwanUiSetup {
  success: boolean;
  command: string;
  error?: string;
}

/**
 * Runs `sinwan-ui init --defaults --yes` in an installed project: it writes
 * `sinwan-ui.json`, the `@/*` alias (tsconfig and Vite), `src/lib/utils`,
 * the theme stylesheet, and installs sinwan-ui-core and its helpers.
 */
export async function setupSinwanUi(
  cwd: string,
  run: typeof runCommand = runCommand,
  bunAvailable: () => Promise<boolean> = () => isPackageManagerAvailable("bun"),
): Promise<SinwanUiSetup> {
  const command = SINWAN_UI_INIT_COMMAND;
  if (!(await bunAvailable())) {
    return {
      success: false,
      command,
      error: "bun is not on PATH (the sinwan-ui CLI runs on Bun)",
    };
  }
  const result = await run("bun", [...SINWAN_UI_INIT_ARGS], { cwd });
  return result.success
    ? { success: true, command }
    : { success: false, command, error: result.error };
}
