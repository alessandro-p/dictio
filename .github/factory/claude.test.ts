import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fill, runClaude } from "./claude";

describe("fill", () => {
  it("replaces every placeholder with its value", () => {
    expect(fill("{{A}} and {{B}}, {{A}} again", { A: "one", B: "two" })).toBe(
      "one and two, one again",
    );
  });

  it("throws on a placeholder with no value", () => {
    expect(() => fill("{{A}} and {{B}}", { A: "one" })).toThrow(
      "No value for {{B}}.",
    );
  });
});

describe("runClaude", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "claude-"));
    vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true });
  });

  /** Puts a `claude` on PATH that prints this and exits with this code. */
  const run = (stdout: string, exitCode: number) => {
    writeFileSync(join(dir, "stdout"), stdout);
    writeFileSync(
      join(dir, "claude"),
      `#!/bin/sh\ncat > /dev/null\ncat "${dir}/stdout"\nexit ${exitCode}\n`,
      { mode: 0o755 },
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const call = () =>
      runClaude({ model: "m", schema: "{}", args: [], prompt: "p" });
    return { call, log };
  };

  it("returns the structured output", () => {
    const { call } = run(
      JSON.stringify({ subtype: "success", structured_output: { ok: true } }),
      0,
    );
    expect(call()).toEqual({ ok: true });
  });

  it("logs the cost of a failed run and says why it failed", () => {
    const { call, log } = run(
      JSON.stringify({
        subtype: "error_max_structured_output_retries",
        is_error: true,
        total_cost_usd: 1.25,
        errors: ["prBody is missing"],
      }),
      1,
    );
    expect(call).toThrow(
      /error_max_structured_output_retries\nprBody is missing/,
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('"total_cost_usd":1.25'),
    );
  });

  it("shows the output of a run that printed no result", () => {
    const { call } = run("Not logged in", 1);
    expect(call).toThrow(/exited with 1\nNot logged in/);
  });

  it("refuses a result marked as an error, even on exit code 0", () => {
    const { call } = run(
      JSON.stringify({
        subtype: "success",
        is_error: true,
        result: "API Error",
        structured_output: { ok: true },
      }),
      0,
    );
    expect(call).toThrow(/API Error/);
  });
});
