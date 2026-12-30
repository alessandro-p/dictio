import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { vi } from "vitest";

import { press } from "@/test/entry-form";

export const REVEAL = "Show translations";
export const KNEW = "I knew it";
export const MISSED = "I didn't";

/** jsdom has no media queries, so this answers the one that training asks. */
export function fakeReducedMotion(isReduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" && isReduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** The term on the card, once it's there to answer. */
export async function shownTerm() {
  await screen.findByRole("button", { name: REVEAL });
  return screen.getByRole("heading", { level: 2 }).textContent;
}

/** Reveals the card on screen and answers it. Returns its term. */
export async function answer(user: UserEvent, knows: boolean) {
  const term = await shownTerm();
  await press(user, REVEAL);
  await press(user, knows ? KNEW : MISSED);
  return term;
}

/**
 * Answers every card up to the end screen, missing the terms given. Returns the
 * terms in the order they came.
 */
export async function answerAll(user: UserEvent, missed: string[] = []) {
  const terms: string[] = [];
  do {
    const term = (await shownTerm()) ?? "";
    await answer(user, !missed.includes(term));
    terms.push(term);
  } while (screen.queryByRole("button", { name: REVEAL }));
  return terms;
}

/** What the end screen says of the session. */
export function score() {
  return screen.findByRole("heading", { level: 1, name: /^You knew/ });
}
