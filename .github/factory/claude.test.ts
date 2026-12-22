import { describe, expect, it } from "vitest";
import { fill, runLog } from "./claude";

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

describe("runLog", () => {
  it("keeps how the run ended and what it cost, and drops its answer", () => {
    const modelUsage = { "claude-opus-5-6": { inputTokens: 12, costUSD: 0.5 } };
    const result = {
      subtype: "error_max_structured_output_retries",
      is_error: true,
      num_turns: 41,
      duration_ms: 600000,
      total_cost_usd: 1.25,
      modelUsage,
      result: "the agent's whole answer",
      session_id: "abc",
    };
    expect(runLog(result)).toEqual({
      subtype: "error_max_structured_output_retries",
      isError: true,
      turns: 41,
      minutes: 10,
      costUsd: 1.25,
      modelUsage,
    });
  });
});
