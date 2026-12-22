import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fill, required, runClaude } from "./claude.ts";

// These types mirror qa-schema.json, which the agent's answer is validated
// against. Change one, change the other.

/** One behaviour the tester checked. */
export type Check = {
  /** The behaviour in a few words, plain text. */
  title: string;
  /** True only if the tester saw it work. */
  passed: boolean;
  /** Markdown: what the tester did and saw. */
  notes: string;
};

/** A screenshot the tester saved. */
export type Screenshot = {
  /** Its name in the screenshots directory, e.g. desktop.png. */
  file: string;
  /** What it shows, plain text. */
  caption: string;
};

/** The agent's whole answer. */
export type QaOutput = {
  summary: string;
  checks: Check[];
  screenshots: Screenshot[];
};

/** The comment body. Images link to `shots/<file>`, which `gh --attach` uploads. */
export const renderQa = (
  output: QaOutput,
  isSaved: (file: string) => boolean,
  runUrl: string,
): string => {
  const verdict = output.checks.every((check) => check.passed)
    ? "PASS"
    : "FAIL";
  const sections = [`## QA: ${verdict}`, output.summary];

  for (const check of output.checks) {
    const result = check.passed ? "Pass" : "Fail";
    sections.push(`### ${result}: ${check.title}`, check.notes);
  }

  const saved = output.screenshots.filter(({ file }) => isSaved(file));
  if (saved.length > 0) sections.push("## Screenshots");
  for (const { file, caption } of saved) {
    // A bracket in the alt text would end the image link early.
    const alt = caption.replace(/[[\]]/g, "");
    sections.push(`**${caption}**`, `![${alt}](shots/${file})`);
  }

  const missing = output.screenshots.filter(({ file }) => !isSaved(file));
  if (missing.length > 0) {
    const files = missing.map(({ file }) => `\`${file}\``).join(", ");
    sections.push(`The tester listed screenshots it never saved: ${files}.`);
  }

  sections.push(
    "---",
    `Tested by the QA workflow ([logs](${runUrl})). It ran the pull request's build in a browser.`,
  );
  return `${sections.join("\n\n")}\n`;
};

// Read-only, plus the browser: files, three git commands that only read
// history, and agent-browser. Anything else is denied without asking.
// Flags: https://code.claude.com/docs/en/cli-reference
const claudeArgs = (schema: string, readDirs: string[]): string[] => [
  // Run once, non-interactively, and exit (headless mode).
  // https://code.claude.com/docs/en/headless
  "--print",
  // No command-running tools unless named in --tools; file tools stay inside
  // the working directories; settings files in the checkout are ignored.
  "--restricted",
  // No MCP servers, not even ones a .mcp.json in the checkout configures.
  "--strict-mcp-config",
  // The only tools that exist: reading files and the shell.
  "--tools",
  "Read,Glob,Grep,Bash",
  // Shell commands that run without asking. Every other call needs approval,
  // and in print mode nobody can give it, so it's denied.
  // https://code.claude.com/docs/en/permissions
  "--allowedTools",
  "Bash(agent-browser *)",
  "Bash(git diff *)",
  "Bash(git log *)",
  "Bash(git show *)",
  // Denied outright, even if a setting allowed them.
  "--disallowedTools",
  "Edit,Write,NotebookEdit",
  // More directories it may read: the ticket and spec's, and the screenshots'.
  "--add-dir",
  ...readDirs,
  // A full model name is a fixed snapshot; an alias moves to newer models.
  // https://platform.claude.com/docs/en/about-claude/models/overview
  "--model",
  "claude-sonnet-5-6",
  // Print one JSON object with the run's result and metadata.
  "--output-format",
  "json",
  // Make the answer match this schema; it arrives in `structured_output`.
  "--json-schema",
  schema,
];

const main = (): void => {
  const ticket = required("TICKET");
  const out = required("QA_OUT");
  const shots = join(out, "shots");
  mkdirSync(shots, { recursive: true });

  const prompt = fill(
    readFileSync(join(import.meta.dirname, "qa.md"), "utf8"),
    {
      PR_NUMBER: required("PR_NUMBER"),
      BASE_REF: required("BASE_REF"),
      APP_URL: required("APP_URL"),
      TICKET: ticket,
      SPEC: required("SPEC"),
      SHOTS: shots,
    },
  );
  const schema = readFileSync(
    join(import.meta.dirname, "qa-schema.json"),
    "utf8",
  );

  // `--json-schema` made the CLI validate the output against the schema.
  const output = runClaude(
    claudeArgs(schema, [dirname(ticket), shots]),
    prompt,
  ) as QaOutput;
  writeFileSync(
    join(out, "comment.md"),
    renderQa(
      output,
      (file) => existsSync(join(shots, file)),
      required("RUN_URL"),
    ),
  );
};

if (import.meta.main) main();
