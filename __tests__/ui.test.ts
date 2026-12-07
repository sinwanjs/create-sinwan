import { describe, expect, it } from "bun:test";
import {
  SINWAN_UI_INIT_ARGS,
  SINWAN_UI_INIT_COMMAND,
  setupSinwanUi,
  supportsSinwanUi,
} from "../src/ui.ts";

describe("supportsSinwanUi", () => {
  it("accepts the Sinwan frontend templates only", () => {
    expect(supportsSinwanUi("bun-sinwan")).toBe(true);
    expect(supportsSinwanUi("vite-sinwan")).toBe(true);
    expect(supportsSinwanUi("bun-sinwan-engine")).toBe(false);
  });
});

describe("setupSinwanUi", () => {
  it("runs sinwan-ui init through bun in the project", async () => {
    const calls: [string, string[], { cwd?: string }][] = [];
    const result = await setupSinwanUi(
      "/tmp/app",
      async (command, args, options = {}) => {
        calls.push([command, args, options]);
        return { success: true };
      },
      async () => true,
    );

    expect(result).toEqual({ success: true, command: SINWAN_UI_INIT_COMMAND });
    expect(calls).toEqual([["bun", [...SINWAN_UI_INIT_ARGS], { cwd: "/tmp/app" }]]);
    expect(SINWAN_UI_INIT_COMMAND).toBe(`bunx ${SINWAN_UI_INIT_ARGS.slice(1).join(" ")}`);
  });

  it("returns the error of a failed run", async () => {
    const result = await setupSinwanUi(
      "/tmp/app",
      async () => ({ success: false, error: "bun exited with code 1" }),
      async () => true,
    );

    expect(result).toEqual({
      success: false,
      command: SINWAN_UI_INIT_COMMAND,
      error: "bun exited with code 1",
    });
  });

  it("needs bun on PATH", async () => {
    let ran = false;
    const result = await setupSinwanUi(
      "/tmp/app",
      async () => {
        ran = true;
        return { success: true };
      },
      async () => false,
    );

    expect(ran).toBe(false);
    expect(result).toEqual({
      success: false,
      command: SINWAN_UI_INIT_COMMAND,
      error: "bun is not on PATH (the sinwan-ui CLI runs on Bun)",
    });
  });

  it("checks for bun by default", async () => {
    const result = await setupSinwanUi("/tmp/app", async () => ({ success: true }));

    expect(result.success).toBe(true);
  });
});
