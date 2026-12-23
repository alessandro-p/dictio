import { describe, expect, it } from "vitest";
import { pairAnswers, type Thread } from "./replies";
import type { Answer } from "./rework";

const SHA = "abcdef1234567890abcdef1234567890abcdef12";

const thread = (
  id: number,
  review = "7",
  body = "**issue:** Missing case",
): Thread => ({
  id: `thread-${id}`,
  comments: {
    nodes: [
      {
        fullDatabaseId: String(id),
        url: `https://finding/${id}`,
        body,
        pullRequestReview: { fullDatabaseId: review },
      },
    ],
  },
});

const answer = (overrides: Partial<Answer>): Answer => ({
  id: 1,
  commit: "abcdef1",
  reply: "Handled the missing case.",
  ...overrides,
});

const pair = (answers: Answer[], threads: Thread[], pushed = [SHA]) =>
  pairAnswers(answers, threads, "7", pushed);

describe("pairAnswers", () => {
  it("names the pushed commit of a fixed finding", () => {
    const { findings, unmatched } = pair([answer({})], [thread(1)]);
    expect(findings).toMatchObject([
      {
        threadId: "thread-1",
        reply: `Fixed in ${SHA}. Handled the missing case.`,
        isFixed: true,
      },
    ]);
    expect(unmatched).toEqual([]);
  });

  it.each([
    ["the agent left the code", null, [SHA]],
    ["nothing was pushed", "abcdef1", []],
    ["the commit isn't among the pushed ones", "1234567", [SHA]],
    ["the commit isn't a hash", "a", [SHA]],
  ])("doesn't call a finding fixed when %s", (_, commit, pushed) => {
    const { findings } = pair([answer({ commit })], [thread(1)], pushed);
    expect(findings).toMatchObject([
      { reply: "Handled the missing case.", isFixed: false },
    ]);
  });

  it("keeps a finding the agent skipped", () => {
    const { findings } = pair([answer({})], [thread(1), thread(2)]);
    expect(findings[1]).toMatchObject({
      url: "https://finding/2",
      reply: undefined,
      isFixed: false,
    });
  });

  it("expects no answer to a finding that isn't an issue", () => {
    const optional = thread(2, "7", "**suggestion:** Repeated setup");
    const { findings, unmatched } = pair([answer({})], [thread(1), optional]);
    expect(findings).toMatchObject([{ threadId: "thread-1" }]);
    expect(unmatched).toEqual([]);
  });

  it("expects an answer to a finding from before there were labels", () => {
    const { findings } = pair([], [thread(1, "7", "**Missing case**\n\nWhy.")]);
    expect(findings).toHaveLength(1);
  });

  it("leaves another review's thread alone, and still shows the answer", () => {
    const answers = [answer({}), answer({ id: 5, commit: null })];
    expect(pair(answers, [thread(1, "8")])).toEqual({
      findings: [],
      unmatched: [
        "Finding 1, commit abcdef1:\n\nHandled the missing case.",
        "Finding 5, no commit:\n\nHandled the missing case.",
      ],
    });
  });

  it("shows a second answer to the same finding", () => {
    const { findings, unmatched } = pair(
      [answer({}), answer({ reply: "Again." })],
      [thread(1)],
    );
    expect(findings).toHaveLength(1);
    expect(unmatched).toEqual(["Finding 1, commit abcdef1:\n\nAgain."]);
  });
});
