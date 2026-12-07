import { Command } from "commander";
import * as p from "@clack/prompts";
import { cyan, green } from "kolorist";
import path from "node:path";
import packageJson from "../package.json" with { type: "json" };
import { describeAgentSetup, parseAgentTools } from "./agents.ts";
import { installDependencies, isPackageManagerAvailable } from "./install.ts";
import { runPrompts, printNextSteps, type CliArgs } from "./prompts.ts";
import { initGit, scaffoldProject } from "./scaffold.ts";
import type { AgentTool } from "./types.ts";
import { SINWAN_UI_INIT_COMMAND, setupSinwanUi, supportsSinwanUi } from "./ui.ts";
import {
  getPackageManagersForTemplate,
  isValidLanguage,
  isValidPackageManager,
  isValidTemplate,
  TEMPLATES,
} from "./utils.ts";

export type Spinner = ReturnType<typeof p.spinner>;

/** The flags as commander parses them: `--agents <tools>` is a string, `--no-agents` is `false`. */
type CliOptions = Omit<CliArgs, "projectName" | "agents"> & {
  agents?: string | false;
};

export interface CliDeps {
  runPrompts: typeof runPrompts;
  scaffoldProject: typeof scaffoldProject;
  initGit: typeof initGit;
  isPackageManagerAvailable: typeof isPackageManagerAvailable;
  installDependencies: typeof installDependencies;
  printNextSteps: typeof printNextSteps;
  setupSinwanUi: typeof setupSinwanUi;
  spinner: () => Spinner;
  log: (message: string) => void;
  error: (message: string) => void;
  exit: (code: number) => never;
  /** Runs `handler` on Ctrl+C until the returned function is called. */
  onInterrupt: (handler: () => void) => () => void;
}

export const defaultCliDeps: CliDeps = {
  runPrompts,
  scaffoldProject,
  initGit,
  isPackageManagerAvailable,
  installDependencies,
  printNextSteps,
  setupSinwanUi,
  spinner: () => p.spinner(),
  log: (message) => console.log(message),
  error: (message) => console.error(message),
  exit: (code) => process.exit(code),
  onInterrupt: (handler) => {
    process.on("SIGINT", handler);
    return () => process.off("SIGINT", handler);
  },
};

export const CLI_VERSION = packageJson.version;

/** The agent docs shipped with this version; the last line of `--help`. */
export const AGENT_DOCS_URL = `https://unpkg.com/create-sinwan@${CLI_VERSION}/agents/llms.txt`;

export function createProgram(deps: CliDeps = defaultCliDeps): Command {
  return new Command()
    .name("create-sinwan")
    .description("Official CLI to scaffold Sinwan projects")
    .version(CLI_VERSION)
    .argument("[project-name]", "Name of the new project")
    .option(
      "-t, --template <template>",
      `Template (${Object.keys(TEMPLATES).join(", ")})`,
    )
    .option("-l, --language <language>", "Language (ts, js)")
    .option(
      "-p, --package-manager <manager>",
      "Package manager (bun, pnpm, npm, yarn)",
    )
    .option("--target-dir <dir>", "Target directory (defaults to project name)")
    .option("--skip-install", "Do not install dependencies")
    .option("--skip-git", "Do not initialize a git repository")
    .option(
      "-f, --force",
      "Remove existing files in the target directory (keeps .git)",
    )
    .option(
      "--agents <tools>",
      "Coding-agent setup: AGENTS.md and agent-notes/ plus claude, cursor (comma-separated) or none (default: claude)",
    )
    .option("--no-agents", "Do not write AGENTS.md or other coding-agent files")
    .option(
      "--ui",
      "Set up sinwan-ui components after the install (sinwan-ui init; default for Sinwan frontend templates)",
    )
    .option("--no-ui", "Do not set up sinwan-ui (and do not ask)")
    .addHelpText("after", `\nDocs for coding agents: ${AGENT_DOCS_URL}`)
    .action(async (projectName: string | undefined, options: CliOptions) => {
      const templateArg = options.template;
      const languageArg = options.language;
      const managerArg = options.packageManager;

      if (templateArg && !isValidTemplate(templateArg)) {
        deps.error(`Invalid template: ${templateArg}`);
        deps.exit(1);
      }
      if (languageArg && !isValidLanguage(languageArg)) {
        deps.error(`Invalid language: ${languageArg}`);
        deps.exit(1);
      }
      if (managerArg && !isValidPackageManager(managerArg)) {
        deps.error(`Invalid package manager: ${managerArg}`);
        deps.exit(1);
      }
      if (
        templateArg &&
        managerArg &&
        isValidTemplate(templateArg) &&
        isValidPackageManager(managerArg)
      ) {
        const allowed = getPackageManagersForTemplate(templateArg);
        if (!allowed.includes(managerArg)) {
          deps.error(
            `Template ${templateArg} only supports ${allowed.join(", ")}, not ${managerArg}.`,
          );
          deps.exit(1);
        }
      }

      if (
        options.ui === true &&
        templateArg &&
        isValidTemplate(templateArg) &&
        !supportsSinwanUi(templateArg)
      ) {
        deps.error(
          `sinwan-ui needs a Sinwan frontend template (bun-sinwan, vite-sinwan), not ${templateArg}.`,
        );
        deps.exit(1);
      }

      let agents: AgentTool[] | null | undefined;
      if (options.agents === false) {
        agents = null;
      } else if (options.agents !== undefined) {
        const parsed = parseAgentTools(options.agents);
        if (!parsed.ok) {
          deps.error(parsed.error);
          return deps.exit(1);
        }
        agents = parsed.tools;
      }

      const createOptions = await deps.runPrompts({
        ...options,
        agents,
        projectName,
      });

      let spinner = deps.spinner();
      // The spinner swallows Ctrl+C, so stop it and exit explicitly.
      const removeInterrupt = deps.onInterrupt(() => {
        spinner.stop("Cancelled.");
        deps.exit(130);
      });
      spinner.start(
        `Creating ${cyan(path.basename(createOptions.targetDir))}...`,
      );

      try {
        const { unresolvedPackages } =
          await deps.scaffoldProject(createOptions);

        if (!createOptions.skipGit) {
          await deps.initGit(createOptions.targetDir);
        }

        spinner.stop(`${green("✔")} Project scaffolded.`);
        if (createOptions.agents !== null) {
          deps.log(
            `Coding-agent setup: ${describeAgentSetup(createOptions.agents)}`,
          );
        }
        if (unresolvedPackages.length > 0) {
          deps.log(
            `Could not fetch the latest version of ${unresolvedPackages.join(", ")} from npm; package.json uses "latest" instead.`,
          );
        }

        let installed = false;
        if (!createOptions.skipInstall) {
          spinner = deps.spinner();
          spinner.start(
            `Installing dependencies with ${cyan(createOptions.packageManager)}...`,
          );

          const available = await deps.isPackageManagerAvailable(
            createOptions.packageManager,
          );
          if (!available) {
            spinner.stop(
              `${createOptions.packageManager} is not available on PATH.`,
            );
            deps.log(
              `Run ${cyan(`cd ${createOptions.targetDir} && ${createOptions.packageManager} install`)} manually.`,
            );
          } else {
            const result = await deps.installDependencies(
              createOptions.targetDir,
              createOptions.packageManager,
            );
            installed = result.success;
            if (result.success) {
              spinner.stop(`${green("✔")} Dependencies installed.`);
            } else {
              spinner.stop(`Install failed: ${result.error}`);
              deps.log(`Run ${cyan(result.command)} manually.`);
            }
          }
        }

        if (createOptions.ui) {
          if (!installed) {
            deps.log(
              `Set sinwan-ui up after installing: ${cyan(SINWAN_UI_INIT_COMMAND)}`,
            );
          } else {
            spinner = deps.spinner();
            spinner.start("Setting up sinwan-ui...");
            const result = await deps.setupSinwanUi(createOptions.targetDir);
            if (result.success) {
              spinner.stop(`${green("✔")} sinwan-ui set up.`);
              deps.log(`Add components: ${cyan("bunx sinwan-ui add button")}`);
            } else {
              spinner.stop(`sinwan-ui setup failed: ${result.error}`);
              deps.log(
                `Run ${cyan(`cd ${createOptions.targetDir} && ${result.command}`)} manually.`,
              );
            }
          }
        }

        deps.printNextSteps(
          createOptions.targetDir,
          createOptions.packageManager,
          !installed,
        );
      } catch (error) {
        spinner.stop(
          `Failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        deps.exit(1);
      } finally {
        removeInterrupt();
      }
    });
}
