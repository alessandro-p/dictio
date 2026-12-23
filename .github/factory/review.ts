import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fill, required, runClaude } from "./claude.ts";

// These types mirror review-schema.json, which the agent's answer is validated
// against. Change one, change the other.

type Axis = "standards" | "spec";

/** From https://conventionalcomments.org. */
type Label = "issue" | "suggestion" | "nitpick" | "question" | "thought";

/** One problem the reviewer found. */
export type Finding = {
  /** The verdict section it belongs to. */
  axis: Axis;
  /** Only an `issue` fails the review. The others are for a person to weigh. */
  label: Label;
  /** The problem in a few words, plain text. */
  title: string;
  /** The file, relative to the repository root. */
  path: string;
  /** The line in the file after the change; posted inline when it's in the diff. */
  line: number;
  /** Markdown: the rule or ticket line it breaks, what is wrong, what to do. */
  body: string;
};

/** The agent's whole answer. */
export type ReviewOutput = {
  /** The Standards axis in one or two sentences. */
  standards: string;
  /** The Spec axis in one or two sentences, or why there is no spec. */
  spec: string;
  /** Every finding from both axes. An axis without an issue passes. */
  findings: Finding[];
  /** What the reviewer wanted to fail the change for, with no standard to cite. */
  missingRules: string[];
};

// GitHub rejects a whole review if one inline comment is outside the diff, so
// only lines inside a hunk, on the new side, are commentable.
export const commentableLines = (diff: string): Map<string, Set<number>> => {
  const files = new Map<string, Set<number>>();
  let inHeader = false;
  let lines: Set<number> | undefined;
  let next = 0;

  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      inHeader = true;
      lines = undefined;
      continue;
    }
    if (inHeader) {
      if (line.startsWith("+++ b/")) {
        lines = new Set();
        files.set(line.slice("+++ b/".length), lines);
      }
      if (!line.startsWith("@@")) continue;
      inHeader = false;
    }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      next = Number(hunk[1]);
      continue;
    }
    if (lines && (line.startsWith("+") || line.startsWith(" "))) {
      lines.add(next);
      next++;
    }
  }

  return files;
};

const HEADINGS: Record<Axis, string> = { standards: "Standards", spec: "Spec" };

const indent = (text: string): string =>
  text
    .split("\n")
    .map((line) => (line ? `  ${line}` : line))
    .join("\n");

const heading = ({ label, title }: Finding): string => `**${label}:** ${title}`;

/**
 * A finding with any label but `issue` doesn't block. One without a label is
 * from an older review, and does. agent-rework.yml has the same pattern.
 */
export const OPTIONAL = /^[*][*](?!issue:)[a-z]+:[*][*] /;

const listed = (finding: Finding, inline: boolean): string => {
  const head = `- ${heading(finding)}, at \`${finding.path}:${finding.line}\``;
  return inline ? head : `${head}\n\n${indent(finding.body)}`;
};

export const isPassing = (findings: Finding[]): boolean =>
  findings.every((finding) => OPTIONAL.test(heading(finding)));

export const renderReview = (
  output: ReviewOutput,
  commentable: Map<string, Set<number>>,
  runUrl: string,
) => {
  const isInline = ({ path, line }: Finding) =>
    commentable.get(path)?.has(line) ?? false;

  const section = (axis: Axis, summary: string): string => {
    const findings = output.findings.filter((finding) => finding.axis === axis);
    const verdict = isPassing(findings) ? "PASS" : "CHANGES REQUESTED";
    const list = findings
      .map((finding) => listed(finding, isInline(finding)))
      .join("\n");
    return [`## ${HEADINGS[axis]}: ${verdict}`, summary, list]
      .filter(Boolean)
      .join("\n\n");
  };

  const rules =
    output.missingRules.length === 0
      ? "None."
      : output.missingRules.map((rule) => `- ${rule}`).join("\n");

  const body = [
    section("standards", output.standards),
    section("spec", output.spec),
    "## Rules this review wanted and could not find",
    rules,
    "---",
    `Reviewed by the review workflow ([logs](${runUrl})). It saw the diff, the coding standards, the ticket and its spec, and nothing else.`,
  ].join("\n\n");

  const comments = output.findings.filter(isInline).map((finding) => ({
    path: finding.path,
    line: finding.line,
    side: "RIGHT" as const,
    body: `${heading(finding)}\n\n${finding.body}`,
  }));

  return { body: `${body}\n`, comments };
};

// A full model name is a fixed snapshot; an alias moves to newer models.
// https://platform.claude.com/docs/en/about-claude/models/overview
const MODEL = "claude-opus-5-6";

// Read-only: files, four git commands that only read history, and sub-agents
// with the same limits. Anything else is denied without asking.
// Flags: https://code.claude.com/docs/en/cli-reference
const claudeArgs = (readDir: string): string[] => [
  // No command-running tools unless named in --tools; file tools stay inside
  // the working directories; settings files in the checkout are ignored.
  "--restricted",
  // No MCP servers, not even ones a .mcp.json in the checkout configures.
  "--strict-mcp-config",
  // The only tools that exist: reading files, the shell, and sub-agents.
  "--tools",
  "Read,Glob,Grep,Bash,Agent",
  // Shell commands that run without asking: git commands that read history.
  // Every other call needs approval, and in print mode nobody can give it, so
  // it's denied.
  // https://code.claude.com/docs/en/permissions
  "--allowedTools",
  "Bash(git diff *)",
  "Bash(git log *)",
  "Bash(git rev-parse *)",
  "Bash(git show *)",
  // Denied outright, even if a setting allowed them.
  "--disallowedTools",
  "Edit,Write,NotebookEdit",
  // One more directory it may read: the one holding the ticket and the spec.
  "--add-dir",
  readDir,
];

/**
 * The commits to review, as `git log` arguments: none from the base branch, and
 * none the last review saw. After a force-push that dropped the commit it saw,
 * they are all new.
 */
export const newCommits = (
  baseRef: string,
  reviewed: string,
  isInBranch: boolean,
): string =>
  ["HEAD", `^origin/${baseRef}`, ...(isInBranch ? [`^${reviewed}`] : [])].join(
    " ",
  );

const isAncestor = (commit: string): boolean =>
  spawnSync("git", ["merge-base", "--is-ancestor", commit, "HEAD"]).status ===
  0;

const main = async (): Promise<void> => {
  const baseRef = required("BASE_REF");
  const ticket = required("TICKET");
  const base = join(import.meta.dirname, "..", "..");

  // Empty on the first review.
  const reviewed = process.env.LAST_REVIEWED;
  const earlier = reviewed
    ? fill(readFileSync(join(import.meta.dirname, "re-review.md"), "utf8"), {
        REVIEWS: join(dirname(ticket), "earlier.md"),
        NEW_COMMITS: newCommits(baseRef, reviewed, isAncestor(reviewed)),
      })
    : "";

  const prompt = fill(
    readFileSync(join(base, ".github/factory/review.md"), "utf8"),
    {
      PR_NUMBER: required("PR_NUMBER"),
      BASE_REF: baseRef,
      SKILL: join(base, ".agents/skills/code-review/SKILL.md"),
      STANDARDS: join(base, "CODING_STANDARDS.md"),
      TICKET: ticket,
      SPEC: join(dirname(ticket), "spec.md"),
      EARLIER: earlier,
    },
  );
  const schema = readFileSync(
    join(base, ".github/factory/review-schema.json"),
    "utf8",
  );

  const output = (await runClaude({
    model: MODEL,
    schema,
    args: claudeArgs(dirname(ticket)),
    prompt,
  })) as ReviewOutput;

  const diff = execFileSync("git", ["diff", `origin/${baseRef}...HEAD`], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const review = renderReview(
    output,
    commentableLines(diff),
    required("RUN_URL"),
  );
  writeFileSync(
    required("REVIEW_OUT"),
    JSON.stringify({
      commit_id: required("HEAD_SHA"),
      event: "COMMENT",
      ...review,
    }),
  );
  appendFileSync(
    required("GITHUB_OUTPUT"),
    `passed=${isPassing(output.findings)}\n`,
  );
};

if (import.meta.main) await main();
