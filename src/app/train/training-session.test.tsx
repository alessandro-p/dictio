import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { press } from "@/test/entry-form";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";
import { tapAt } from "@/test/taps";
import {
  answer,
  answerAll,
  fakeReducedMotion,
  KNEW,
  MISSED,
  REVEAL,
  score,
  shownTerm,
} from "@/test/training";

beforeEach(() => fakeReducedMotion(false));

const casa = {
  term: "casa",
  translations: ["house", "home"],
  exampleSentences: ["La casa è grande.", "Vado a casa."],
  note: "Feminine.",
  tags: ["nouns"],
};

/** Ten entries, which two shuffles leave alike once in millions of times. */
const TEN = [..."abcdefghij"];
const tenEntries = TEN.map((term) => ({ term }));

const main = () => within(screen.getByRole("main"));

async function openTraining(id: string) {
  const page = await openRoute(`/train?id=${id}`);
  await shownTerm();
  return page;
}

test("a session shows every entry once, in a new random order each time", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary(tenEntries);

  const first = await openTraining(id);
  const firstOrder = await answerAll(user);
  expect(firstOrder.toSorted()).toEqual(TEN);
  expect((await score()).textContent).toBe("You knew 10 of 10");
  first.unmount();

  await openTraining(id);
  const secondOrder = await answerAll(user);
  expect(secondOrder.toSorted()).toEqual(TEN);
  expect(secondOrder).not.toEqual(firstOrder);
});

test("a card shows only the term, then what the entry says about it but its tags", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa]);
  await openTraining(id);

  for (const text of [
    ...casa.translations,
    ...casa.exampleSentences,
    casa.note,
    ...casa.tags,
  ]) {
    expect(main().queryByText(text)).toBeNull();
  }
  const term = main().getByRole("heading", { level: 2 });
  expect(term.textContent).toBe("casa");
  expect(term.lang).toBe("it");
  expect(screen.queryByRole("button", { name: KNEW })).toBeNull();
  await expectNoAxeViolations();

  await press(user, REVEAL);

  expect(term.isConnected).toBe(true);
  const parts = main()
    .getAllByRole("group")
    .map((part) => [
      part.ariaLabel,
      [...part.querySelectorAll("p")].map(({ textContent }) => textContent),
    ]);
  expect(parts).toEqual([
    ["Translations", ["house", "home"]],
    ["Example sentences", ["La casa è grande.", "Vado a casa."]],
    ["Note", ["Feminine."]],
  ]);
  expect(main().getByText("house").lang).toBe("en");
  expect(main().queryByText("nouns")).toBeNull();
  expect(screen.queryByRole("button", { name: REVEAL })).toBeNull();
  expect(screen.getByRole("button", { name: MISSED })).toBeTruthy();
  await expectNoAxeViolations();
});

test("what is revealed is announced to screen readers", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa]);
  await openTraining(id);
  // They only announce changes to a region that was already there.
  const region = screen.getByRole("main").querySelector("[aria-live=polite]");
  expect(region?.textContent).toBe("");

  await press(user, REVEAL);

  expect(region?.isConnected).toBe(true);
  expect(region?.textContent).toContain("house");
});

test("training has a close button that leads to the glossary, and no other way to leave it", async () => {
  const id = await saveGlossary([casa]);
  await openTraining(id);

  const links = main().getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]?.getAttribute("aria-label")).toBe("Close training");
  expect(links[0]?.getAttribute("href")).toBe(`/glossary?id=${id}`);
  expect(
    screen.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["End session", REVEAL]);
});

test("End session stops early, and the score counts only the cards answered", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary(tenEntries);
  await openTraining(id);
  await answer(user, true);
  await answer(user, false);
  await answer(user, true);
  // Seen but not answered, it doesn't count.
  await press(user, REVEAL);

  await press(user, "End session");

  expect((await score()).textContent).toBe("You knew 2 of 3");
  expect(screen.queryByRole("button", { name: KNEW })).toBeNull();
});

/** Opens a session of two entries. Returns the term it starts with. */
async function openTwoCards() {
  const id = await saveGlossary([{ term: "casa" }, { term: "mela" }]);
  await openTraining(id);
  return shownTerm();
}

const button = (name: string) => screen.getByRole("button", { name });
const cardTerm = () => screen.getByRole("heading", { level: 2 }).textContent;

test("the second tap of a double tap neither answers a card nor reveals the next", async () => {
  const first = await openTwoCards();

  tapAt(button(REVEAL), { x: 100 });
  // What takes a button's place gets the second tap where it was.
  tapAt(button(KNEW), { x: 110, after: 150 });
  expect(cardTerm()).toBe(first);
  // Nor does a third one.
  tapAt(button(KNEW), { x: 100, after: 150 });
  expect(cardTerm()).toBe(first);

  tapAt(button(KNEW), { x: 100, after: 600 });
  expect(cardTerm()).not.toBe(first);
  tapAt(button(REVEAL), { x: 100, after: 150 });
  expect(button(REVEAL)).toBeTruthy();
});

test("an ignored tap doesn't put off the next one that counts", async () => {
  const first = await openTwoCards();

  tapAt(button(REVEAL), { x: 100 });
  tapAt(button(KNEW), { x: 100, after: 250 });
  expect(cardTerm()).toBe(first);
  // 500ms after the tap that revealed.
  tapAt(button(KNEW), { x: 100, after: 250 });

  expect(cardTerm()).not.toBe(first);
});

test("a slow double click, which the browser counts, answers nothing", async () => {
  const first = await openTwoCards();

  tapAt(button(REVEAL), { x: 100 });
  // Where the system's double click is slow.
  tapAt(button(KNEW), { x: 100, after: 1000, detail: 2 });

  expect(cardTerm()).toBe(first);
});

test("a double tap that begins on something else reveals nothing", async () => {
  await openTwoCards();

  tapAt(document.body, { x: 100 });
  tapAt(button(REVEAL), { x: 100, after: 150 });

  expect(button(REVEAL)).toBeTruthy();
});

test.each([
  { name: "a quick tap elsewhere", x: 144, after: 150 },
  { name: "a tap at the same spot 400ms later", x: 100, after: 400 },
])("$name counts", async ({ x, after }) => {
  const first = await openTwoCards();

  tapAt(button(REVEAL), { x: 100 });
  tapAt(button(KNEW), { x, after });

  expect(cardTerm()).not.toBe(first);
});

test("a key press starts afresh, for a tap right after it", async () => {
  const user = userEvent.setup();
  await openTwoCards();

  tapAt(button(REVEAL), { x: 100 });
  // Answers, as the focus is on "I knew it".
  await user.keyboard("{Enter}");
  tapAt(button(REVEAL), { x: 100, after: 150 });

  expect(button(KNEW)).toBeTruthy();
});

test("Enter pressed twice reveals and answers, however quickly", async () => {
  const user = userEvent.setup();
  const first = await openTwoCards();
  expect(document.activeElement).toBe(button(REVEAL));

  await user.keyboard("{Enter}{Enter}");

  expect(cardTerm()).not.toBe(first);
});

test("the reveal animates, but not for a person who asked for reduced motion", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa]);
  // jsdom doesn't animate, so the class stands for the motion a person sees.
  const animated = () =>
    screen.getByRole("main").querySelector("[class*=animate-]");

  const page = await openTraining(id);
  await press(user, REVEAL);
  expect(animated()?.textContent).toContain("house");
  page.unmount();

  fakeReducedMotion(true);
  await openTraining(id);
  await press(user, REVEAL);
  expect(screen.getByText("house")).toBeTruthy();
  expect(animated()).toBeNull();
});

test("an entry deleted in another tab is skipped, on the card or still to come", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary(tenEntries);
  await openTraining(id);
  const first = await answer(user, true);
  const shown = await shownTerm();
  await press(user, REVEAL);
  const toCome = TEN.find((term) => term !== first && term !== shown);

  await deleteInAnotherTab([shown, toCome]);

  // The next card comes with its translations still to reveal.
  await waitFor(async () => expect(await shownTerm()).not.toBe(shown));
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: REVEAL }),
    ),
  );
  const rest = await answerAll(user);
  expect([first, shown, toCome, ...rest].toSorted()).toEqual(TEN);
  expect((await score()).textContent).toBe("You knew 8 of 8");
});

test("a session whose entries are all deleted in another tab ends with its score", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([{ term: "casa" }, { term: "mela" }]);
  await openTraining(id);
  await answer(user, true);

  await deleteInAnotherTab(["casa", "mela"]);

  expect((await score()).textContent).toBe("You knew 1 of 1");
});

async function deleteInAnotherTab(terms: (string | null | undefined)[]) {
  const { Dexie } = await import("dexie");
  const otherTab = await new Dexie("dictio").open();
  await act(() =>
    otherTab
      .table("entries")
      .filter(({ term }) => terms.includes(term))
      .delete(),
  );
  otherTab.close();
}
