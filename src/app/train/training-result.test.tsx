import { act, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { card, field, fillEntry, press, save, terms } from "@/test/entry-form";
import { fakeListEnd, scrollNearBottom } from "@/test/list-end";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";
import {
  answer,
  answerAll,
  fakeReducedMotion,
  KNEW,
  REVEAL,
  score,
  shownTerm,
} from "@/test/training";

beforeEach(() => fakeReducedMotion(false));

const RETRY = "Train missed entries";

const casa = {
  term: "casa",
  translations: ["house", "home"],
  exampleSentences: ["La casa è grande."],
  note: "Feminine.",
  tags: ["nouns"],
};
const mela = { term: "mela" };
const pane = { term: "pane" };
const zia = { term: "zia" };

const url = () => location.pathname + location.search;

async function expectFocusOn(name: string, role = "button") {
  const expected = await screen.findByRole(role, { name });
  await waitFor(() => expect(document.activeElement).toBe(expected));
}

const undoBar = () => screen.queryByRole("region", { name: "Deleted entry" });

/** Trains on these entries up to the end screen, missing the terms given. */
async function finishSession(
  user: UserEvent,
  entries: (typeof mela)[],
  missed: string[],
) {
  const id = await saveGlossary(entries);
  await openRoute(`/train?id=${id}`);
  await answerAll(user, missed);
  await score();
  return id;
}

/** Deletes a missed entry, and waits for its card to go and the bar to come. */
async function deleteMissed(user: UserEvent, term: string) {
  await press(user, `Delete ${term}`);
  await waitFor(() => expect(terms()).not.toContain(term));
  await screen.findByRole("button", { name: "Undo" });
}

test("the end screen has the score and a full card for each missed entry", async () => {
  const user = userEvent.setup();
  await finishSession(user, [zia, casa, mela], ["zia", "casa"]);

  expect((await score()).textContent).toBe("You knew 1 of 3");
  expect(terms()).toEqual(["casa", "zia"]);
  for (const text of ["house", "home", "La casa è grande.", "Feminine."]) {
    expect(card("casa").getByText(text)).toBeTruthy();
  }
  // The session is over, so the tags are back.
  expect(card("casa").getByText("nouns")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Close training" })).toBeTruthy();
  await expectNoAxeViolations();
});

test("with nothing missed there are no cards and nothing to retry", async () => {
  const user = userEvent.setup();
  const id = await finishSession(user, [casa, mela], []);

  expect((await score()).textContent).toBe("You knew 2 of 2");
  expect(terms()).toEqual([]);
  expect(screen.queryByRole("button", { name: RETRY })).toBeNull();
  expect(screen.getByRole("link", { name: "Done" }).getAttribute("href")).toBe(
    `/glossary?id=${id}`,
  );
  await expectFocusOn("Done", "link");
  await expectNoAxeViolations();
});

test("a missed entry can be edited in place, and shows its new values", async () => {
  const user = userEvent.setup();
  const id = await finishSession(user, [casa, mela], ["casa", "mela"]);

  await press(user, "Edit casa");
  await screen.findByRole("dialog", { name: "Edit entry" });
  expect(field("Term").value).toBe("casa");
  await fillEntry(user, { term: "palazzo", translations: ["palace"] });
  await save(user);

  await waitFor(() => expect(terms()).toEqual(["mela", "palazzo"]));
  expect(card("palazzo").getByText("palace")).toBeTruthy();
  expect((await score()).textContent).toBe("You knew 0 of 2");
  expect(url()).toBe(`/train?id=${id}`);
  await expectFocusOn("Edit palazzo");
});

test("a term already taken leads to that entry's form, still at the end screen", async () => {
  const user = userEvent.setup();
  const id = await finishSession(user, [casa, mela], ["casa"]);
  await press(user, "Edit casa");
  await screen.findByRole("dialog", { name: "Edit entry" });
  await fillEntry(user, { term: "mela" });
  await save(user);

  await user.click(
    await screen.findByRole("link", { name: "Edit the existing entry" }),
  );

  await waitFor(() => expect(field("Term").value).toBe("mela"));
  expect(location.pathname).toBe("/train");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(url()).toBe(`/train?id=${id}`));
  expect((await score()).textContent).toBe("You knew 1 of 2");
  // It has no card here, as it wasn't missed.
  await expectFocusOn(RETRY);
});

test("a deleted entry leaves the list and the retry, but not the score", async () => {
  const user = userEvent.setup();
  await finishSession(user, [casa, mela, pane, zia], ["casa", "mela", "zia"]);

  await deleteMissed(user, "mela");

  expect(terms()).toEqual(["casa", "zia"]);
  expect((await score()).textContent).toBe("You knew 1 of 4");
  await expectFocusOn("Undo");
  await expectNoAxeViolations();

  await press(user, RETRY);
  expect((await answerAll(user)).toSorted()).toEqual(["casa", "zia"]);
  expect((await score()).textContent).toBe("You knew 2 of 2");
});

test("Undo puts a missed entry back in the list, with focus", async () => {
  const user = userEvent.setup();
  await finishSession(user, [casa, mela, zia], ["casa", "mela"]);
  await deleteMissed(user, "casa");

  await press(user, "Undo");

  await waitFor(() => expect(terms()).toEqual(["casa", "mela"]));
  await expectFocusOn("Edit casa");

  await deleteMissed(user, "casa");
  await press(user, "Dismiss");
  await expectFocusOn("Edit mela");
});

test("deleting the last missed entry takes the retry away", async () => {
  const user = userEvent.setup();
  await finishSession(user, [casa, mela], ["casa"]);

  await deleteMissed(user, "casa");

  expect(screen.queryByRole("button", { name: RETRY })).toBeNull();
  expect((await score()).textContent).toBe("You knew 1 of 2");
  await press(user, "Dismiss");
  await expectFocusOn("Done", "link");
});

test("deleting every entry of the glossary leaves the score on screen", async () => {
  const user = userEvent.setup();
  await finishSession(user, [casa], ["casa"]);

  await deleteMissed(user, "casa");

  expect((await score()).textContent).toBe("You knew 0 of 1");
  await press(user, "Undo");
  await waitFor(() => expect(terms()).toEqual(["casa"]));
});

test("a retry has only the missed entries, in a new random order", async () => {
  const user = userEvent.setup();
  const known = [..."klm"];
  const missed = [..."abcdefghij"];
  const id = await saveGlossary(
    [...known, ...missed].map((term) => ({ term })),
  );
  await openRoute(`/train?id=${id}`);
  const order = await answerAll(user, missed);
  expect((await score()).textContent).toBe("You knew 3 of 13");

  await press(user, RETRY);

  await shownTerm();
  expect(terms()).toEqual([]);
  const retried = await answerAll(user, ["d"]);
  expect(retried.toSorted()).toEqual(missed);
  expect(retried).not.toEqual(order.filter((term) => missed.includes(term)));
  expect((await score()).textContent).toBe("You knew 9 of 10");

  // The second session's one missed entry, not the first one's ten.
  expect(terms()).toEqual(["d"]);
  await press(user, RETRY);
  expect(await answerAll(user)).toEqual(["d"]);
  expect((await score()).textContent).toBe("You knew 1 of 1");
});

test("the Undo bar is out of the way while training, and back at the end screen", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa, mela, zia]);
  await openRoute(`/glossary?id=${id}`);
  await user.click(await screen.findByRole("button", { name: "Delete zia" }));
  await waitFor(() => expect(terms()).toEqual(["casa", "mela"]));
  await expectFocusOn("Undo");

  await user.click(screen.getByRole("link", { name: /^Train / }));
  await shownTerm();
  expect(undoBar()).toBeNull();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();

  await answerAll(user, ["casa", "mela"]);
  expect(undoBar()).toBeTruthy();
  // It has been there all along, so it doesn't take focus.
  await expectFocusOn(RETRY);

  await press(user, RETRY);
  await shownTerm();
  expect(undoBar()).toBeNull();

  await user.click(screen.getByRole("link", { name: "Close training" }));
  await screen.findByRole("heading", { level: 1, name: "Trip to Rome" });
  expect(undoBar()).toBeTruthy();
});

test("an entry Undo brings back after the session doesn't resume it", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa, mela]);
  await openRoute(`/train?id=${id}`);
  await answer(user, false);
  const { deleteEntry } = await import("@/lib/storage");
  const { offerUndo } = await import("@/lib/undo");
  const left = await shownTerm();
  // As when the person leaves, deletes it in the glossary, and comes back.
  await act(async () => {
    const entryId = await findEntryId(id, left);
    const deleted = await deleteEntry(entryId);
    if (deleted.ok && deleted.entry) offerUndo(deleted.entry, "it");
  });
  expect((await score()).textContent).toBe("You knew 0 of 1");
  await screen.findByRole("button", { name: "Undo" });

  await press(user, "Undo");

  await waitFor(() => expect(undoBar()).toBeNull());
  expect((await score()).textContent).toBe("You knew 0 of 1");
  expect(screen.queryByRole("button", { name: REVEAL })).toBeNull();
  expect(terms()).not.toContain(left);
  // It has no card here, as it wasn't answered.
  await expectFocusOn(RETRY);
});

/** The id the database has for this glossary's entry. */
async function findEntryId(glossaryId: string, term: string | null) {
  const { Dexie } = await import("dexie");
  const database = await new Dexie("dictio").open();
  const entry = await database.table("entries").get({ glossaryId, term });
  database.close();
  return entry.id;
}

test("an edit form left in the URL doesn't open when the session ends", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa]);
  // As after a reload, or going forward to it from a retry.
  await openRoute(
    `/train?id=${id}&sheet=edit&entry=${await findEntryId(id, "casa")}`,
  );

  await answerAll(user, ["casa"]);

  await score();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(url()).toBe(`/train?id=${id}`);
});

test("a whole session works from the keyboard, with focus moving along", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  (await screen.findByRole("link", { name: /^Train / })).focus();
  await user.keyboard("{Enter}");

  // The term is read out with the button that has focus.
  const first = await shownTerm();
  await expectFocusOn(REVEAL);
  expect(describedBy()).toBe(first);
  await user.keyboard("{Enter}");
  await expectFocusOn(KNEW);
  await user.keyboard(" ");

  const second = await shownTerm();
  expect(second).not.toBe(first);
  await expectFocusOn(REVEAL);
  expect(describedBy()).toBe(second);
  await user.keyboard(" ");
  await expectFocusOn(KNEW);
  await user.tab();
  expect(document.activeElement?.textContent).toBe("I didn't");
  await user.keyboard("{Enter}");

  await expectFocusOn(RETRY);
  expect(describedBy()).toBe("You knew 1 of 2");
  await user.keyboard("{Enter}");
  expect(await shownTerm()).toBe(second);
  await expectFocusOn(REVEAL);
  await user.tab({ shift: true });
  await user.tab({ shift: true });
  await expectFocusOn("End session");
  await user.keyboard("{Enter}");
  expect((await score()).textContent).toBe("You knew 0 of 0");
  await expectFocusOn("Done", "link");
  await user.keyboard("{Enter}");
  expect(url()).toBe(`/glossary?id=${id}`);
});

/** What a screen reader adds to the name of the control that has focus. */
function describedBy() {
  const id = document.activeElement?.getAttribute("aria-describedby");
  return id && document.getElementById(id)?.textContent;
}

test("the missed entries load more cards near the bottom, as any list", async () => {
  fakeListEnd();
  const user = userEvent.setup();
  const entries = Array.from({ length: 51 }, (_, index) => ({
    term: `term ${index}`,
  }));
  await finishSession(
    user,
    entries,
    entries.map(({ term }) => term),
  );
  expect(terms()).toHaveLength(50);

  await scrollNearBottom();

  await waitFor(() => expect(terms()).toHaveLength(51));
});

// As when the list only changes after the form has closed.
test("a card that moves past the loaded ones just after its edit form closed gives the retry its focus", async () => {
  fakeListEnd();
  const user = userEvent.setup();
  const entries = Array.from({ length: 51 }, (_, index) => ({
    term: `term ${String(index + 1).padStart(2, "0")}`,
  }));
  const glossaryId = await finishSession(
    user,
    entries,
    entries.map(({ term }) => term),
  );
  await press(user, "Edit term 01");
  await screen.findByRole("dialog", { name: "Edit entry" });
  const id = new URLSearchParams(location.search).get("entry") ?? "";
  await user.keyboard("{Escape}");
  await expectFocusOn("Edit term 01");

  vi.resetModules();
  const otherTab = await import("@/lib/storage");
  const zebra = {
    term: "zebra",
    translations: ["zebra"],
    exampleSentences: [],
    note: "",
    tags: [],
  };
  await act(() => otherTab.saveEntry({ glossaryId, ...zebra }, id));

  await waitFor(() => expect(terms()[0]).toBe("term 02"));
  expect(terms()).not.toContain("zebra");
  await expectFocusOn(RETRY);
});
