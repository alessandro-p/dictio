import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fill, required, runClaude } from "./claude.ts";
import { builderArgs } from "./implement.ts";

// These types mirror rework-schema.json. Change one, change the other.

/** What the agent did about one finding that has a thread. */
export type Answer = {
  /** The finding's comment on GitHub. */
  id: number;
  /** The commit that fixes it. Null when the agent left the code. */
  commit: string | null;
  /** Markdown: what changed, or why nothing did. */
  reply: string;
};

export type ReworkOutput = {
  answers: Answer[];
  /** The pull request comment, in Markdown: what has no thread. */
  summary: string;
};

// A full model name is a fixed snapshot; an alias moves to newer models.
// https://platform.claude.com/docs/en/about-claude/models/overview
const MODEL = "claude-sonnet-5-6";

const main = async (): Promise<void> => {
  const ticket = required("TICKET");
  const prompt = fill(
    readFileSync(join(import.meta.dirname, "rework.md"), "utf8"),
    {
      PR_NUMBER: required("PR_NUMBER"),
      BASE_REF: required("BASE_REF"),
      REPORTS: required("REPORTS"),
      TICKET: ticket,
      SPEC: join(dirname(ticket), "spec.md"),
    },
  );
  const schema = readFileSync(
    join(import.meta.dirname, "rework-schema.json"),
    "utf8",
  );

  const output = (await runClaude({
    model: MODEL,
    schema,
    args: builderArgs(dirname(ticket)),
    prompt,
  })) as ReworkOutput;
  // In the log too, so a run that commits nothing still says why.
  const report = JSON.stringify(output, null, 2);
  console.log(report);
  writeFileSync(required("REPORT"), report);
};

if (import.meta.main) await main();
