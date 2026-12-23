import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import type { Answer, ReworkOutput } from "./rework.ts";
import { required } from "./claude.ts";

/** A review thread as GitHub's GraphQL API returns it. */
export type Thread = {
  id: string;
  isResolved: boolean;
  /** Oldest first: the finding, then its replies. */
  comments: {
    nodes: {
      databaseId: number;
      body: string;
      pullRequestReview: { databaseId: number } | null;
    }[];
  };
};

type Plan = {
  threadId: string;
  /** The finding's comment, which the reply goes under. */
  commentId: number;
  answer: Answer;
  /** Undefined when this run has already replied. */
  body: string | undefined;
  resolve: boolean;
};

/**
 * What to do in each thread. The answers come from a machine that ran the pull
 * request's code, so an id counts only if GitHub has it in this review, and a
 * fix only if its commit was pushed.
 */
export const planReplies = (
  answers: Answer[],
  threads: Thread[],
  review: number,
  pushed: string[],
  runUrl: string,
): { plans: Plan[]; unmatched: Answer[] } => {
  const open = new Map<number, Thread>();
  for (const thread of threads) {
    const finding = thread.comments.nodes[0];
    if (finding?.pullRequestReview?.databaseId === review) {
      open.set(finding.databaseId, thread);
    }
  }

  const plans: Plan[] = [];
  const unmatched: Answer[] = [];
  for (const answer of answers) {
    const thread = open.get(answer.id);
    if (!thread) {
      unmatched.push(answer);
      continue;
    }
    // One answer per thread.
    open.delete(answer.id);
    const { commit } = answer;
    const fix =
      commit && /^[0-9a-f]{7,40}$/.test(commit)
        ? pushed.find((sha) => sha.startsWith(commit))
        : undefined;
    // The logs link marks the reply as this run's, for when it is re-run.
    const logs = `([logs](${runUrl}))`;
    const replied = thread.comments.nodes.some(({ body }) =>
      body.includes(logs),
    );
    const text = `${fix ? `Fixed in ${fix}. ` : ""}${answer.reply} ${logs}`;
    plans.push({
      threadId: thread.id,
      commentId: answer.id,
      answer,
      body: replied ? undefined : text,
      resolve: fix !== undefined && !thread.isResolved,
    });
  }
  return { plans, unmatched };
};

const gh = (...args: string[]): string =>
  execFileSync("gh", ["api", ...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

const THREADS = `query($owner: String!, $name: String!, $pr: Int!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $pr) {
      reviewThreads(first: 50, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          isResolved
          comments(first: 100) {
            nodes { databaseId body pullRequestReview { databaseId } }
          }
        }
      }
    }
  }
}`;

const RESOLVE = `mutation($thread: ID!) {
  resolveReviewThread(input: { threadId: $thread }) { thread { id } }
}`;

type Page = {
  data: {
    repository: { pullRequest: { reviewThreads: { nodes: Thread[] } } };
  };
};

const fetchThreads = (repo: string, pr: string): Thread[] => {
  const [owner = "", name = ""] = repo.split("/");
  const pages = JSON.parse(
    gh(
      "graphql",
      "--paginate",
      "--slurp",
      ...["-f", `query=${THREADS}`],
      ...["-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `pr=${pr}`],
    ),
  ) as Page[];
  return pages.flatMap(
    ({ data }) => data.repository.pullRequest.reviewThreads.nodes,
  );
};

/** Whether it worked. One failure must not stop the rest. */
const attempt = (what: string, action: () => unknown): boolean => {
  try {
    action();
    return true;
  } catch {
    console.log(`::warning::Couldn't ${what}.`);
    return false;
  }
};

const main = (): void => {
  const repo = required("GH_REPO");
  const pr = required("PR_NUMBER");
  const { answers } = JSON.parse(
    readFileSync(required("REPORT"), "utf8"),
  ) as ReworkOutput;

  let threads: Thread[] = [];
  attempt("read the review's threads", () => {
    threads = fetchThreads(repo, pr);
  });
  const { plans, unmatched } = planReplies(
    answers,
    threads,
    Number(required("REVIEW")),
    (process.env.PUSHED ?? "").split("\n").filter(Boolean),
    required("RUN_URL"),
  );

  const unposted = [...unmatched];
  for (const { threadId, commentId, answer, body, resolve } of plans) {
    const posted =
      body === undefined ||
      attempt(`reply to ${commentId}`, () =>
        gh(
          `repos/${repo}/pulls/${pr}/comments/${commentId}/replies`,
          "-f",
          `body=${body}`,
        ),
      );
    if (!posted) unposted.push(answer);
    // Never resolved without the reply that says why.
    if (posted && resolve) {
      attempt(`resolve the thread of ${commentId}`, () =>
        gh("graphql", "-f", `query=${RESOLVE}`, "-f", `thread=${threadId}`),
      );
    }
  }
  writeFileSync(
    required("UNPOSTED"),
    unposted.map(({ reply }) => `- ${reply}\n`).join(""),
  );
};

if (import.meta.main) main();
