import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import type { Answer, ReworkOutput } from "./rework.ts";
import { required } from "./claude.ts";
import { NOT_BLOCKING } from "./review.ts";

/** A review thread as GitHub's GraphQL API returns it. */
export type Thread = {
  id: string;
  /** Only the first: the finding. */
  comments: {
    nodes: {
      fullDatabaseId: string;
      url: string;
      body: string;
      pullRequestReview: { fullDatabaseId: string } | null;
    }[];
  };
};

/**
 * Pairs each of the review's findings with its answer. The answers come from a
 * machine that ran the pull request's code, so an id counts only if GitHub has
 * it in this review, and a fix only if its commit was pushed.
 */
export const pairAnswers = (
  answers: Answer[],
  threads: Thread[],
  review: string,
  pushed: string[],
) => {
  const findings = threads.flatMap(({ id: threadId, comments }) => {
    const finding = comments.nodes[0];
    if (finding?.pullRequestReview?.fullDatabaseId !== review) return [];
    // Left for a person, so nobody expects an answer.
    if (finding.body.startsWith(NOT_BLOCKING)) return [];
    const { fullDatabaseId: id, url } = finding;
    const answer = answers.find((each) => String(each.id) === id);
    const commit = answer?.commit;
    const fix =
      commit && /^[0-9a-f]{7,40}$/.test(commit)
        ? pushed.find((sha) => sha.startsWith(commit))
        : undefined;
    const reply = answer && `${fix ? `Fixed in ${fix}. ` : ""}${answer.reply}`;
    return [{ threadId, id, url, answer, reply, isFixed: Boolean(fix) }];
  });
  const unmatched = answers
    .filter((answer) => !findings.some((each) => each.answer === answer))
    .map(
      ({ id, commit, reply }) =>
        `Finding ${id}, ${commit ? `commit ${commit}` : "no commit"}:\n\n${reply}`,
    );
  return { findings, unmatched };
};

const gh = (...args: string[]): string =>
  execFileSync("gh", ["api", ...args], { encoding: "utf8" });

const THREADS = `query($owner: String!, $name: String!, $pr: Int!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $pr) {
      reviewThreads(first: 100, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          comments(first: 1) {
            nodes { fullDatabaseId url body pullRequestReview { fullDatabaseId } }
          }
        }
      }
    }
  }
}`;

const RESOLVE = `mutation($thread: ID!) {
  resolveReviewThread(input: { threadId: $thread }) { thread { id } }
}`;

/** Undefined when it failed. One failure must not stop the rest. */
const attempt = <T>(what: string, action: () => T): T | undefined => {
  try {
    return action();
  } catch {
    console.log(`::warning::Couldn't ${what}.`);
    return undefined;
  }
};

const main = (): void => {
  const pr = required("PR_NUMBER");
  const { answers } = JSON.parse(
    readFileSync(required("REPORT"), "utf8"),
  ) as ReworkOutput;

  // gh fills in {owner} and {repo} from GH_REPO.
  const threads = attempt("read the review's threads", () =>
    gh(
      ...["graphql", "--paginate", "-f", `query=${THREADS}`],
      ...["-F", "owner={owner}", "-F", "name={repo}", "-F", `pr=${pr}`],
      ...["--jq", ".data.repository.pullRequest.reviewThreads.nodes[]"],
    )
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Thread),
  );
  const { findings, unmatched } = pairAnswers(
    answers,
    threads ?? [],
    required("REVIEW"),
    (process.env.PUSHED ?? "").split("\n").filter(Boolean),
  );

  const unposted = [...unmatched];
  if (!threads) {
    unposted.unshift("The threads couldn't be read, so none has a reply.");
  }
  for (const { threadId, id, url, reply, isFixed } of findings) {
    if (reply === undefined) {
      unposted.push(`${url}\n\nThe agent gave no answer.`);
      continue;
    }
    const posted = attempt(`reply to ${id}`, () =>
      gh(
        `repos/{owner}/{repo}/pulls/${pr}/comments/${id}/replies`,
        ...["-f", `body=${reply}`],
      ),
    );
    // Never resolved without the reply that says why.
    if (posted === undefined) unposted.push(`${url}\n\n${reply}`);
    else if (isFixed) {
      attempt(`resolve the thread of ${id}`, () =>
        gh("graphql", "-f", `query=${RESOLVE}`, "-f", `thread=${threadId}`),
      );
    }
  }
  writeFileSync(required("UNPOSTED"), unposted.join("\n\n"));
};

if (import.meta.main) main();
