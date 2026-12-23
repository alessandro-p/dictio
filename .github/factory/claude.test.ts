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

  /** Puts a `claude` on PATH that runs this shell script. */
  const fake = (script: string) => {
    writeFileSync(
      join(dir, "claude"),
      `#!/bin/sh\ncat > /dev/null\n${script}\n`,
      { mode: 0o755 },
    );
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const call = () =>
      runClaude({ model: "m", schema: "{}", args: [], prompt: "p" });
    return { call, log };
  };

  /** One that prints these events, one a line, and exits with this code. */
  const run = (events: (object | string)[], exitCode: number) => {
    const lines = events.map((event) =>
      typeof event === "string" ? event : JSON.stringify(event),
    );
    writeFileSync(join(dir, "stdout"), lines.join("\n"));
    return fake(`cat "${dir}/stdout"\nexit ${exitCode}`);
  };

  const success = {
    type: "result",
    subtype: "success",
    structured_output: { ok: true },
  };

  const says = (...content: object[]) => ({
    type: "assistant",
    message: { content },
  });

  it("returns the structured output", async () => {
    const { call } = run([success], 0);
    await expect(call()).resolves.toEqual({ ok: true });
  });

  it("logs what the agent says and calls, one line each", async () => {
    const { call, log } = run(
      [
        says(
          { type: "text", text: "::error::Reading\nthe ticket" },
          { type: "tool_use", name: "Bash", input: { command: "pnpm test" } },
        ),
        success,
      ],
      0,
    );
    await call();
    // Never at the start of a line, where the runner would obey `::`.
    expect(log).toHaveBeenCalledWith("claude: ::error::Reading the ticket");
    expect(log).toHaveBeenCalledWith('tool: Bash {"command":"pnpm test"}');
  });

  it("cuts a long line short", async () => {
    const { call, log } = run(
      [says({ type: "text", text: "a".repeat(2000) }), success],
      0,
    );
    await call();
    expect(log).toHaveBeenCalledWith(`claude: ${"a".repeat(500)}…`);
  });

  it("keeps what a tool returned out of the log", async () => {
    const { call, log } = run(
      [
        {
          type: "user",
          message: {
            content: [{ type: "tool_result", content: "TOKEN=hunter2" }],
          },
        },
        success,
      ],
      0,
    );
    await call();
    expect(JSON.stringify(log.mock.calls)).not.toContain("hunter2");
  });

  it("logs why it is retrying the API", async () => {
    const { call, log } = run(
      [
        {
          type: "system",
          subtype: "api_retry",
          attempt: 2,
          max_retries: 10,
          error_status: 529,
          error: "overloaded",
        },
        success,
      ],
      0,
    );
    await call();
    expect(log).toHaveBeenCalledWith("retry: 2/10 overloaded (529)");
  });

  it("logs each event while the run is still going", async () => {
    const seen = join(dir, "seen");
    // Waits, up to 2s, for the test to have seen the first line.
    const { call, log } = fake(
      [
        `echo '${JSON.stringify(says({ type: "text", text: "working" }))}'`,
        `for i in $(seq 40); do [ -e "${seen}" ] && break; sleep 0.05; done`,
        `[ -e "${seen}" ] || exit 1`,
        `echo '${JSON.stringify(success)}'`,
      ].join("\n"),
    );
    log.mockImplementation((line) => {
      if (line === "claude: working") writeFileSync(seen, "");
    });
    await expect(call()).resolves.toEqual({ ok: true });
  });

  it("logs the cost of a failed run and says why it failed", async () => {
    const { call, log } = run(
      [
        {
          type: "result",
          subtype: "error_max_structured_output_retries",
          is_error: true,
          total_cost_usd: 1.25,
          errors: ["prBody is missing"],
        },
      ],
      1,
    );
    await expect(call()).rejects.toThrow(
      /error_max_structured_output_retries\nprBody is missing/,
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('"total_cost_usd":1.25'),
    );
  });

  it("shows the output of a run that printed no result", async () => {
    const { call } = run(["Not logged in"], 1);
    await expect(call()).rejects.toThrow(/exited with 1\nNot logged in/);
  });

  it("refuses a result marked as an error, even on exit code 0", async () => {
    const { call } = run(
      [{ ...success, is_error: true, result: "API Error" }],
      0,
    );
    await expect(call()).rejects.toThrow(/API Error/);
  });
});
