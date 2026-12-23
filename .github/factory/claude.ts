import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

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

// The fields read here of the events the CLI prints.
type Result = {
  type: "result";
  subtype: string;
  is_error?: boolean;
  result?: string;
  errors?: string[];
  structured_output?: unknown;
  num_turns?: number;
  duration_ms?: number;
  total_cost_usd?: number;
  modelUsage?: unknown;
  permission_denials?: { tool_input: unknown }[];
};

type Event =
  | Result
  | {
      type: "system";
      subtype: string;
      attempt?: number;
      max_retries?: number;
      error?: string;
      error_status?: number | null;
    }
  | {
      type: "assistant";
      message: {
        content: (
          | { type: "text"; text: string }
          | { type: "tool_use"; name: string; input: unknown }
          | { type: "thinking" }
        )[];
      };
    }
  | { type: "user" };

const parseEvent = (line: string): Event | undefined => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

// One short line: the runner obeys `::` at the start of a line, and a tool's
// input can be a whole file.
const oneLine = (text: string): string => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 500 ? `${line.slice(0, 500)}…` : line;
};

// What a tool returned is left out: the logs are public, and a command's output
// can hold anything on the machine.
// Events: https://code.claude.com/docs/en/headless
const logProgress = (event: Event): void => {
  if (event.type === "system" && event.subtype === "api_retry") {
    const { attempt, max_retries, error, error_status } = event;
    console.log(
      `retry: ${attempt}/${max_retries} ${error} (${error_status ?? "no response"})`,
    );
  }
  if (event.type !== "assistant") return;
  for (const block of event.message.content) {
    if (block.type === "text") console.log(`claude: ${oneLine(block.text)}`);
    if (block.type === "tool_use") {
      console.log(
        `tool: ${block.name} ${oneLine(JSON.stringify(block.input))}`,
      );
    }
  }
};

const logResult = (result: Result): void => {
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
};

/**
 * Runs `claude` once, logs what it does as it goes and what it cost, and returns
 * its structured output, which the CLI validated against the schema.
 * Flags: https://code.claude.com/docs/en/cli-reference
 */
export const runClaude = async ({
  model,
  schema,
  args,
  prompt,
}: Run): Promise<unknown> => {
  const claude = spawn(
    "claude",
    [
      // Run once, non-interactively, and exit (headless mode).
      // https://code.claude.com/docs/en/headless
      "--print",
      ...args,
      "--model",
      model,
      // Print one JSON event per line as the run goes, the last of them its
      // result. In print mode this needs `--verbose`.
      "--output-format",
      "stream-json",
      "--verbose",
      // Make the answer match this schema; it arrives in `structured_output`.
      "--json-schema",
      schema,
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );

  let result: Result | undefined;
  const unparsed: string[] = [];
  const status = await new Promise<number | null>((resolve, reject) => {
    claude.on("error", reject);
    claude.on("close", resolve);
    createInterface({ input: claude.stdout }).on("line", (line) => {
      const event = parseEvent(line);
      if (!event) {
        unparsed.push(line);
      } else if (event.type === "result") {
        result = event;
        logResult(event);
      } else {
        logProgress(event);
      }
    });
    // A CLI that exits without reading the prompt: its exit code says why.
    claude.stdin.on("error", () => {});
    claude.stdin.end(prompt);
  });

  if (status !== 0 || !result || result.is_error) {
    const reasons = result
      ? [result.subtype, ...(result.errors ?? []), result.result]
      : unparsed;
    throw new Error(
      [`claude exited with ${status}`, ...reasons].filter(Boolean).join("\n"),
    );
  }
  if (!result.structured_output) {
    throw new Error(`No structured output (${result.subtype}).`);
  }
  return result.structured_output;
};
