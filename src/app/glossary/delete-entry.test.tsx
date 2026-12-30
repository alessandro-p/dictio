import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Dexie } from "dexie";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import {
  card,
  field,
  fillEntry,
  press,
  save,
  terms,
  type EntryValues,
} from "@/test/entry-form";
import { openRoute } from "@/test/routes";

/** A glossary with these entries, saved on an earlier visit. */
async function createGlossary(
  entries: (EntryValues & { term: string })[],
  name = "Trip to Rome",
) {
  const { createGlossary, saveEntry } = await import("@/lib/storage");
  const created = await createGlossary({
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  for (const values of entries) {
    const saved = await saveEntry({
      glossaryId: created.id,
      translations: ["translation"],
      exampleSentences: [],
      note: "",
      tags: [],
      ...values,
    });
    if (!saved.ok) throw new Error(saved.error);
  }
  return created.id;
}

const casa = {
  term: "casa",
  translations: ["house", "home"],
  exampleSentences: ["La casa è grande.", "Vado a casa."],
  note: "Feminine.",
  tags: ["nouns", "home"],
};
const mela = { term: "mela" };
const zia = { term: "zia" };

const button = (name: string) => screen.findByRole("button", { name });

async function expectFocusOn(name: string) {
  const expected = await button(name);
  await waitFor(() => expect(document.activeElement).toBe(expected));
}

/** Deletes an entry, and waits for its card to go and the bar to come. */
async function deleteEntry(user: UserEvent, term: string) {
  await user.click(await button(`Delete ${term}`));
  await waitFor(() => expect(announcement()).toBe(`Deleted “${term}”.`));
  await waitFor(() => expect(terms()).not.toContain(term));
}

/** What another tab does to the database. */
async function inAnotherTab(change: (otherTab: Dexie) => Promise<unknown>) {
  const otherTab = await new Dexie("dictio").open();
  await act(() => change(otherTab));
  otherTab.close();
}

/** Fails every write of this kind, as on a full disk. */
function failWrites(method: "add" | "delete") {
  return vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });
}

/** The Undo bar, which has its message in a live region. */
const undoBar = () => screen.findByRole("region", { name: "Deleted entry" });
const announcement = () => screen.getByRole("status").textContent;

async function expectNoUndoBar() {
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull(),
  );
  expect(screen.queryByRole("region", { name: "Deleted entry" })).toBeNull();
  expect(announcement()).toBe("");
}

test("Delete removes the entry at once, and Undo brings it back unchanged", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByText("2 entries");
  const before = card("casa").getByRole("heading").closest("li")?.innerHTML;
  // Screen readers only announce changes to a region that was already there.
  const liveRegion = screen.getByRole("status");
  expect(liveRegion.textContent).toBe("");

  await press(user, "Delete casa");

  await screen.findByText("1 entry");
  await waitFor(() => expect(terms()).toEqual(["mela"]));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  within(await undoBar()).getByRole("button", { name: "Dismiss" });
  expect(screen.getByRole("status")).toBe(liveRegion);
  expect(liveRegion.textContent).toBe("Deleted “casa”.");
  await expectNoAxeViolations();

  await press(user, "Undo");

  await screen.findByText("2 entries");
  await waitFor(() => expect(terms()).toEqual(["casa", "mela"]));
  expect(card("casa").getByRole("heading").closest("li")?.innerHTML).toBe(
    before,
  );
  await expectNoUndoBar();
  await expectNoAxeViolations();
});

test("the bar stays until it is dismissed, on other screens too", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");

  await user.click(await button("Glossary settings"));
  await screen.findByRole("dialog");
  await user.keyboard("{Escape}");
  await user.click(
    await screen.findByRole("link", { name: "Back to your glossaries" }),
  );
  await screen.findByText("1 entry");
  expect(announcement()).toBe("Deleted “casa”.");

  await press(user, "Dismiss");

  await expectNoUndoBar();
  expect(screen.getByText("1 entry")).toBeTruthy();
});

test("Undo works from home, where the count goes back up", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  await user.click(
    await screen.findByRole("link", { name: "Back to your glossaries" }),
  );
  await screen.findByText("1 entry");

  await press(user, "Undo");

  await screen.findByText("2 entries");
  await expectNoUndoBar();
  await expectFocusOn("Add");
});

test("deleting another entry replaces the bar, and Undo brings back only that one", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela, zia]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");

  await deleteEntry(user, "zia");

  expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
  await press(user, "Undo");
  await waitFor(() => expect(terms()).toEqual(["mela", "zia"]));
  await expectNoUndoBar();
});

test("if the term was added again meanwhile, Undo changes nothing and says why", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  await user.click(await button("New entry"));
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, { term: "Casa", translations: ["household"] });
  await save(user);
  await button("Edit Casa");

  await press(user, "Undo");

  await waitFor(() =>
    expect(announcement()).toBe(
      "Deleted “casa”.This term is already in the glossary.",
    ),
  );
  expect(document.activeElement).toBe(await button("Undo"));
  expect(terms()).toEqual(["Casa"]);
  expect(card("Casa").getByText("household")).toBeTruthy();
  expect(card("Casa").queryByText("house")).toBeNull();
  await expectNoAxeViolations();

  // Once the term is free again, so is the way back.
  await user.click(await button("Edit Casa"));
  await screen.findByRole("dialog", { name: "Edit entry" });
  await fillEntry(user, { term: "famiglia" });
  await save(user);
  await button("Edit famiglia");
  await press(user, "Undo");
  await waitFor(() => expect(terms()).toEqual(["casa", "famiglia"]));
});

test("if another tab deleted the glossary meanwhile, Undo brings nothing back", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await createGlossary([mela], "Verbs");
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  await inAnotherTab((otherTab) => otherTab.table("glossaries").delete(id));
  await screen.findByRole("heading", { name: "This glossary isn't here" });

  await press(user, "Undo");

  await waitFor(() =>
    expect(announcement()).toBe(
      "Deleted “casa”.Its glossary is gone, so it can't come back.",
    ),
  );
  await inAnotherTab(async (otherTab) =>
    expect(await otherTab.table("entries").count()).toBe(1),
  );

  await press(user, "Dismiss");
  await expectNoUndoBar();
  expect(document.activeElement).toBe(
    screen.getByRole("link", { name: "Go to your glossaries" }),
  );
});

test("deleting the entry's glossary takes the bar away", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  await user.click(await button("Glossary settings"));
  await user.click(await button("Delete glossary"));
  await screen.findByRole("alertdialog");

  await press(user, "Delete");

  await screen.findByRole("heading", { name: "Welcome to dictio" });
  await expectNoUndoBar();
});

test("deleting another glossary leaves the bar", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  const other = await createGlossary([], "Verbs");
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  act(() => history.pushState(null, "", `/glossary?id=${other}`));
  await screen.findByRole("heading", { name: "Verbs" });
  await user.click(await button("Glossary settings"));
  await user.click(await button("Delete glossary"));
  await screen.findByRole("alertdialog");

  await press(user, "Delete");

  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(announcement()).toBe("Deleted “casa”.");
  await press(user, "Undo");
  await screen.findByText("1 entry");
});

test("an Undo that fails to save keeps the bar, and trying again works", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  const add = failWrites("add");

  await press(user, "Undo");

  await waitFor(() =>
    expect(announcement()).toBe("Deleted “casa”.Couldn't undo. Try again."),
  );
  expect(document.activeElement).toBe(await button("Undo"));
  expect(terms()).toEqual(["mela"]);

  add.mockRestore();
  await press(user, "Undo");
  await waitFor(() => expect(terms()).toEqual(["casa", "mela"]));
  await expectNoUndoBar();
});

test("a Delete that fails says so on the card, and leaves the bar as it was", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  const remove = failWrites("delete");

  await press(user, "Delete mela");

  expect((await card("mela").findByRole("alert")).textContent).toBe(
    "Couldn't delete. Nothing has changed. Try again.",
  );
  expect(announcement()).toBe("Deleted “casa”.");
  await expectNoAxeViolations();

  remove.mockRestore();
  await deleteEntry(user, "mela");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("tapping Undo twice brings the entry back once, without a message", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  const finishOtherWrite = await keepDatabaseBusy();

  await press(user, "Undo");
  await press(user, "Undo");
  finishOtherWrite();

  await waitFor(() => expect(terms()).toEqual(["casa"]));
  // Long enough for the second one to finish, if there were one.
  await new Promise((resolve) => setTimeout(resolve, 100));
  await expectNoUndoBar();
});

test("an Undo that finishes just after another entry was deleted leaves that one's bar", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  const finishOtherWrite = await keepDatabaseBusy("entries");

  await press(user, "Delete mela");
  await press(user, "Undo");
  finishOtherWrite();

  await waitFor(() => expect(terms()).toEqual(["casa"]));
  await waitFor(() => expect(announcement()).toBe("Deleted “mela”."));
  await expectFocusOn("Undo");
});

test("Delete still offers Undo if another tab deleted the entry just before", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await openRoute(`/glossary?id=${id}`);
  await button("Delete casa");
  const otherTab = await new Dexie("dictio").open();
  const finishOtherWrite = await keepDatabaseBusy("entries");
  // Queued ahead of this tab's, so its card is still there when tapped.
  const deleted = otherTab.transaction("rw", "entries", () =>
    otherTab.table("entries").clear(),
  );

  await press(user, "Delete casa");
  finishOtherWrite();
  await act(() => deleted);
  otherTab.close();

  await screen.findByText("No entries yet");
  await expectFocusOn("Undo");
  await press(user, "Undo");
  await waitFor(() => expect(terms()).toEqual(["casa"]));
});

test("a sheet opened while Delete is under way keeps focus", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await button("Delete casa");
  const finishOtherWrite = await keepDatabaseBusy("entries");

  await press(user, "Delete casa");
  await press(user, "New entry");
  await screen.findByRole("dialog", { name: "New entry" });
  await waitFor(() => expect(document.activeElement).toBe(field("Term")));
  finishOtherWrite();

  await screen.findByRole("button", { name: "Undo", hidden: true });
  expect(document.activeElement).toBe(field("Term"));
});

test("a sheet opened while Undo is under way keeps focus", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  const finishOtherWrite = await keepDatabaseBusy();

  await press(user, "Undo");
  await press(user, "New entry");
  await screen.findByRole("dialog", { name: "New entry" });
  await waitFor(() => expect(document.activeElement).toBe(field("Term")));
  finishOtherWrite();

  await screen.findByRole("button", { name: "Edit casa", hidden: true });
  // Long enough for the card to take focus, if it were going to.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(document.activeElement).toBe(field("Term"));
});

test("the whole of it works from the keyboard", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa, mela, zia]);
  await openRoute(`/glossary?id=${id}`);
  (await button("Edit mela")).focus();
  await user.tab();
  expect(document.activeElement).toBe(await button("Delete mela"));

  await user.keyboard("{Enter}");
  await waitFor(() => expect(terms()).toEqual(["casa", "zia"]));
  await expectFocusOn("Undo");

  await user.keyboard("{Enter}");
  await waitFor(() => expect(terms()).toEqual(["casa", "mela", "zia"]));
  await expectFocusOn("Edit mela");

  await user.tab();
  await user.keyboard("{Enter}");
  await expectFocusOn("Undo");
  await user.tab();
  expect(document.activeElement).toBe(await button("Dismiss"));
  await user.keyboard("{Enter}");
  await expectNoUndoBar();
  await expectFocusOn("Edit zia");
});

test.each([
  { deleted: "zia", next: "Edit mela", why: "the last entry" },
  { deleted: "casa", next: "Edit mela", why: "the first entry" },
])(
  "dismissing the bar after $why gives a neighbour focus",
  async ({ deleted, next }) => {
    const user = userEvent.setup();
    const id = await createGlossary([casa, mela, zia]);
    await openRoute(`/glossary?id=${id}`);
    await deleteEntry(user, deleted);

    await press(user, "Dismiss");

    await expectFocusOn(next);
  },
);

test("the only entry's bar gives + focus when dismissed, and its card after Undo", async () => {
  const user = userEvent.setup();
  const id = await createGlossary([casa]);
  await openRoute(`/glossary?id=${id}`);
  await deleteEntry(user, "casa");
  await screen.findByText("No entries yet");
  await press(user, "Undo");
  await expectFocusOn("Edit casa");

  await deleteEntry(user, "casa");
  await press(user, "Dismiss");

  await expectFocusOn("New entry");
});
