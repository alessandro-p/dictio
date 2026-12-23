import { spawnSync } from "node:child_process";

export const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}.`);
  return value;
};

export const fill = (
  template: string,
  values: Record<string, string>,
): string =>
  template.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`No value for ${placeholder}.`);
    return value;
  });

type Run = {
  model: string;
  /** The JSON Schema the answer must match. */
  schema: string;
  /** The flags that say what this agent may do. */
  args: string[];
  prompt: string;
};

const parseResult = (stdout: string) => {
  try {
    return JSON.parse(stdout);
  } catch {
    return undefined;
  }
};

/**
 * Runs `claude` once, logs how the run went and what it cost, and returns its
 * structured output, which the CLI validated against the schema.
 * Flags: https://code.claude.com/docs/en/cli-reference
 */
export const runClaude = ({ model, schema, args, prompt }: Run): unknown => {
  const claude = spawnSync(
    "claude",
    [
      // Run once, non-interactively, and exit (headless mode).
      // https://code.claude.com/docs/en/headless
      "--print",
      ...args,
      "--model",
      model,
      // Print one JSON object with the run's result and metadata.
      "--output-format",
      "json",
      // Make the answer match this schema; it arrives in `structured_output`.
      "--json-schema",
      schema,
    ],
    { input: prompt, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (claude.error) throw claude.error;

  // A failed run exits non-zero but can still print its result, so log first.
  const result = parseResult(claude.stdout);
  if (result) {
    // https://code.claude.com/docs/en/agent-sdk/typescript (SDKResultMessage)
    const { subtype, is_error, num_turns, duration_ms } = result;
    const { total_cost_usd, modelUsage } = result;
    console.log(
      JSON.stringify({
        subtype,
        is_error,
        num_turns,
        duration_ms,
        total_cost_usd,
        modelUsage,
      }),
    );
    for (const denial of result.permission_denials ?? []) {
      console.log(`Denied: ${JSON.stringify(denial.tool_input)}`);
    }
  }
  if (claude.status !== 0 || !result || result.is_error) {
    const reasons = result
      ? [result.subtype, ...(result.errors ?? []), result.result]
      : [claude.stdout];
    throw new Error(
      [`claude exited with ${claude.status}`, ...reasons, claude.stderr]
        .filter(Boolean)
        .join("\n"),
    );
  }
  if (!result.structured_output) {
    throw new Error(`No structured output (${result.subtype}).`);
  }
  return result.structured_output;
};
