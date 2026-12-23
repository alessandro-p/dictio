import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fill, required, runClaude } from "./claude.ts";

// This mirrors implement-schema.json. Change one, change the other.
type ImplementOutput = {
  /** The pull request description, in Markdown. */
  prBody: string;
};

// A full model name is a fixed snapshot; an alias moves to newer models.
// https://platform.claude.com/docs/en/about-claude/models/overview
export const MODEL = "claude-opus-5-6";

// Edits files, runs pnpm, and commits through the pre-commit hook. It doesn't
// push: the workflow does that from another machine.
// Flags: https://code.claude.com/docs/en/cli-reference
export const builderArgs = (readDir: string): string[] => [
  // No permission checks, like the reference factory. An allowlist would not
  // hold here: `pnpm exec` runs any program. The wall is the workflow's job
  // split, which leaves this machine no secret but the Claude token.
  // https://code.claude.com/docs/en/permission-modes
  "--dangerously-skip-permissions",
  // One more directory it may read: the one holding the ticket and the spec.
  "--add-dir",
  readDir,
];

const main = async (): Promise<void> => {
  const ticket = required("TICKET");
  const prompt = fill(
    readFileSync(join(import.meta.dirname, "implement.md"), "utf8"),
    { TICKET: ticket, SPEC: join(dirname(ticket), "spec.md") },
  );
  const schema = readFileSync(
    join(import.meta.dirname, "implement-schema.json"),
    "utf8",
  );

  const output = (await runClaude({
    model: MODEL,
    schema,
    args: builderArgs(dirname(ticket)),
    prompt,
  })) as ImplementOutput;
  // In the log too, so a run that commits nothing still says why.
  console.log(output.prBody);
  writeFileSync(required("PR_BODY"), output.prBody);
};

if (import.meta.main) await main();
