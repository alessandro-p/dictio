import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fill, required, runClaude } from "./claude.ts";

// These types mirror screenshots-schema.json, which the agent's answer is
// validated against. Change one, change the other.

/** A screenshot the agent saved. */
export type Screenshot = {
  /** Its name in the screenshots directory, e.g. desktop.png. */
  file: string;
  /** What it shows, plain text. */
  caption: string;
};

/** The agent's whole answer. */
export type ScreenshotsOutput = {
  summary: string;
  screenshots: Screenshot[];
  /** New or changed screens without a screenshot, and why. */
  missed: { screen: string; reason: string }[];
};

/**
 * The comment body. Images link to `shots/<file>`, which `gh --attach` uploads.
 * The marker at the end tells the rework workflow no person wrote it.
 */
export const renderScreenshots = (
  output: ScreenshotsOutput,
  isSaved: (file: string) => boolean,
  runUrl: string,
  commit: string,
): string => {
  const sections = ["## Screenshots", output.summary];
  const missed = output.missed.map(
    ({ screen, reason }) => `- ${screen}: ${reason}`,
  );

  for (const { file, caption } of output.screenshots) {
    if (!isSaved(file)) {
      missed.push(`- ${caption}: \`${file}\` was listed but never saved.`);
      continue;
    }
    // A bracket in the alt text would end the image link early.
    const alt = caption.replace(/[[\]]/g, "");
    sections.push(`**${caption}**`, `![${alt}](shots/${file})`);
  }

  if (missed.length > 0) sections.push("### Not captured", missed.join("\n"));

  sections.push(
    "---",
    `Taken by the screenshots workflow ([logs](${runUrl})) from the build of ${commit}.`,
    "<!-- factory -->",
  );
  return `${sections.join("\n\n")}\n`;
};

/**
 * Deletes what the report doesn't list. The schema caps the list at ten, but
 * the agent can save more, and the workflow attaches every file it finds.
 */
export const removeUnlisted = (
  shots: string,
  screenshots: Screenshot[],
): void => {
  const listed = new Set(screenshots.map(({ file }) => file));
  for (const file of readdirSync(shots)) {
    if (!listed.has(file)) rmSync(join(shots, file), { recursive: true });
  }
};

// A full model name is a fixed snapshot; an alias moves to newer models.
// https://platform.claude.com/docs/en/about-claude/models/overview
const MODEL = "claude-haiku-5-5";

// Read-only, plus the browser: files, three git commands that only read
// history, and agent-browser. Anything else is denied without asking.
// Flags: https://code.claude.com/docs/en/cli-reference
const claudeArgs = (readDirs: string[]): string[] => [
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
];

const main = async (): Promise<void> => {
  const ticket = required("TICKET");
  const out = required("SCREENSHOTS_OUT");
  const shots = join(out, "shots");
  mkdirSync(shots, { recursive: true });

  const prompt = fill(
    readFileSync(join(import.meta.dirname, "screenshots.md"), "utf8"),
    {
      PR_NUMBER: required("PR_NUMBER"),
      BASE_REF: required("BASE_REF"),
      APP_URL: required("APP_URL"),
      TICKET: ticket,
      SPEC: join(dirname(ticket), "spec.md"),
      SHOTS: shots,
    },
  );
  const schema = readFileSync(
    join(import.meta.dirname, "screenshots-schema.json"),
    "utf8",
  );

  const output = (await runClaude({
    model: MODEL,
    schema,
    args: claudeArgs([dirname(ticket), shots]),
    prompt,
  })) as ScreenshotsOutput;
  removeUnlisted(shots, output.screenshots);
  writeFileSync(
    join(out, "comment.md"),
    renderScreenshots(
      output,
      (file) => existsSync(join(shots, file)),
      required("RUN_URL"),
      required("HEAD_SHA"),
    ),
  );
};

if (import.meta.main) await main();
