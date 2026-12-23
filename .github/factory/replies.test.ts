import { describe, expect, it } from "vitest";
import { planReplies, type Thread } from "./replies";
import type { Answer } from "./rework";

const REVIEW = 7;
const SHA = "abcdef1234567890abcdef1234567890abcdef12";

const thread = (
  id: number,
  { review = REVIEW, isResolved = false, replies = [] as string[] } = {},
): Thread => ({
  id: `thread-${id}`,
  isResolved,
  comments: {
    nodes: ["finding", ...replies].map((body, index) => ({
      databaseId: id + index * 1000,
      body,
      pullRequestReview: { databaseId: index === 0 ? review : 99 },
    })),
  },
});

const answer = (overrides: Partial<Answer>): Answer => ({
  id: 1,
  commit: "abcdef1",
  reply: "Handled the missing case.",
  ...overrides,
});

const plan = (answers: Answer[], threads: Thread[], pushed = [SHA]) =>
  planReplies(answers, threads, REVIEW, pushed, "https://run");

describe("planReplies", () => {
  it("names the pushed commit and resolves a fixed finding", () => {
    expect(plan([answer({})], [thread(1)]).plans).toMatchObject([
      {
        threadId: "thread-1",
        commentId: 1,
        body: `Fixed in ${SHA}. Handled the missing case. ([logs](https://run))`,
        resolve: true,
      },
    ]);
  });

  it("leaves a disputed finding open", () => {
    const { plans } = plan([answer({ commit: null })], [thread(1)]);
    expect(plans).toMatchObject([
      {
        body: "Handled the missing case. ([logs](https://run))",
        resolve: false,
      },
    ]);
  });

  it.each([
    ["nothing was pushed", "abcdef1", []],
    ["the commit isn't among the pushed ones", "1234567", [SHA]],
    ["the commit isn't a hash", "", [SHA]],
  ])("doesn't call a finding fixed when %s", (_, commit, pushed) => {
    const [only] = plan([answer({ commit })], [thread(1)], pushed).plans;
    expect(only?.resolve).toBe(false);
    expect(only?.body).not.toContain("Fixed in");
  });

  it("leaves alone threads that aren't this review's findings", () => {
    const answers = [
      answer({ id: 1 }),
      answer({ id: 1002 }),
      answer({ id: 5 }),
    ];
    const threads = [thread(1, { review: 8 }), thread(2, { replies: ["ok"] })];
    expect(plan(answers, threads)).toEqual({ plans: [], unmatched: answers });
  });

  it("answers a finding once", () => {
    const second = answer({ reply: "Again." });
    const { plans, unmatched } = plan([answer({}), second], [thread(1)]);
    expect(plans).toHaveLength(1);
    expect(unmatched).toEqual([second]);
  });

  it("only resolves what is left when the same run is repeated", () => {
    const replies = ["Fixed. ([logs](https://run))"];
    const { plans } = plan(
      [answer({ id: 1 }), answer({ id: 2 })],
      [thread(1, { replies }), thread(2, { replies, isResolved: true })],
    );
    expect(plans).toMatchObject([
      { body: undefined, resolve: true },
      { body: undefined, resolve: false },
    ]);
  });
});
