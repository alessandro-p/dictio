import { act, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import {
  card,
  errorAt,
  field,
  fillEntry,
  itemValues,
  press,
  save,
  terms,
  type EntryValues,
} from "@/test/entry-form";
import { openRoute } from "@/test/routes";

async function createGlossary(name = "My glossary") {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  return created.id;
}

/** An entry saved on an earlier visit. */
async function addEntry(
  glossaryId: string,
  values: EntryValues & { term: string },
) {
  const { saveEntry } = await import("@/lib/storage");
  const saved = await saveEntry({
    glossaryId,
    translations: ["translation"],
    exampleSentences: [],
    note: "",
    tags: [],
    ...values,
  });
  if (!saved.ok) throw new Error(saved.error);
}

const casa = {
  term: "casa",
  translations: ["house", "home"],
  exampleSentences: ["La casa è grande."],
  note: "Feminine.",
  tags: ["nouns", "home"],
};

function editButton(term: string) {
  return screen.findByRole("button", { name: `Edit ${term}` });
}

async function openEdit(user: UserEvent, term: string) {
  await user.click(await editButton(term));
  return screen.findByRole("dialog", { name: "Edit entry" });
}

/** The sheet has gone, and focus is on this button. */
async function expectClosedSheet(findButton: () => Promise<HTMLElement>) {
  const button = await findButton();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(button));
}

const url = () => location.pathname + location.search;

test("Edit opens the entry's values, and saving changes updates its card", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await addEntry(id, { term: "mela" });
  await openRoute(`/glossary?id=${id}`);

  const sheet = await openEdit(user, "casa");

  expect(url()).toMatch(
    new RegExp(`^/glossary\\?id=${id}&sheet=edit&entry=[\\da-f-]{36}$`),
  );
  await waitFor(() => expect(document.activeElement).toBe(field("Term")));
  expect(sheet.contains(document.activeElement)).toBe(true);
  expect(field("Term").value).toBe("casa");
  expect(itemValues("Translation")).toEqual(["house", "home"]);
  expect(itemValues("Example sentence")).toEqual(["La casa è grande."]);
  expect(field("Note").value).toBe("Feminine.");
  expect(itemValues("Tag")).toEqual(["nouns", "home"]);
  await expectNoAxeViolations();

  await press(user, "Move translation 2 up");
  await press(user, "Remove tag 1");
  await fillEntry(user, { term: " zia ", note: "", tags: ["family"] });
  await save(user);

  await expectClosedSheet(() => editButton("zia"));
  expect(url()).toBe(`/glossary?id=${id}`);
  await waitFor(() => expect(terms()).toEqual(["mela", "zia"]));
  expect(
    card("zia").getByRole("group", { name: "Translations" }),
  ).toHaveProperty("textContent", "homehouse");
  expect(card("zia").getByText("La casa è grande.")).toBeTruthy();
  expect(card("zia").getByText("family")).toBeTruthy();
  expect(card("zia").queryByText("nouns")).toBeNull();
  expect(card("zia").queryByRole("group", { name: "Note" })).toBeNull();
  expect(card("mela").getByText("translation")).toBeTruthy();
  await expectNoAxeViolations();
});

test.each([
  { way: "Back", close: () => Promise.resolve(history.back()) },
  { way: "Escape", close: () => userEvent.keyboard("{Escape}") },
])("$way closes the edit form, changing nothing", async ({ close }) => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  await fillEntry(user, { term: "mela" });

  await close();

  await expectClosedSheet(() => editButton("casa"));
  expect(url()).toBe(`/glossary?id=${id}`);
});

test("the rules for a new entry hold for an edited one", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");

  await fillEntry(user, {
    term: " ",
    translations: [" ", ""],
    note: "a".repeat(2001),
    tags: ["nouns, plural"],
  });
  await save(user);

  await screen.findAllByRole("alert");
  expect(errorAt("Term")).toBe("Enter a term.");
  expect(errorAt("Translation 1")).toBe("Enter a translation.");
  expect(errorAt("Note")).toBe(
    "The note is too long. Use 2,000 characters or fewer.",
  );
  expect(errorAt("Tag 1")).toBe("A tag can't have commas.");
  expect(document.activeElement).toBe(field("Term"));
  await user.keyboard("{Escape}");
  await expectClosedSheet(() => editButton("casa"));
});

test("an entry's own term can change case", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");

  await fillEntry(user, { term: "Casa" });
  await save(user);

  await expectClosedSheet(() => editButton("Casa"));
});

test("a failed edit keeps what was typed, and trying again saves it", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  await fillEntry(user, { term: "mela" });
  const put = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(() => {
      throw new DOMException("The disk is full", "QuotaExceededError");
    });

  await save(user);

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't save. Your changes are still here. Try again, or export your data.",
  );
  expect(field("Term").value).toBe("mela");

  put.mockRestore();
  await save(user);
  await expectClosedSheet(() => editButton("mela"));
});

const duplicate =
  "This term is already in the glossary.Edit the existing entry";

/** The existing entry's edit form, opened from the message at the term. */
async function followDuplicateLink(user: UserEvent) {
  await user.click(
    screen.getByRole("link", { name: "Edit the existing entry" }),
  );
  await screen.findByRole("dialog", { name: "Edit entry" });
  await waitFor(() => expect(field("Term").value).toBe("casa"));
  await waitFor(() => expect(document.activeElement).toBe(field("Term")));
}

test("a new entry whose term exists is refused, with a link that edits the existing one", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await user.click(await screen.findByRole("button", { name: "New entry" }));
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, { term: "  CASA ", translations: ["household"] });

  await save(user);

  await screen.findByRole("alert");
  expect(errorAt("Term")).toBe(duplicate);
  expect(document.activeElement).toBe(field("Term"));
  expect(field("Term").value).toBe("  CASA ");
  await expectNoAxeViolations();

  await followDuplicateLink(user);
  expect(itemValues("Translation")).toEqual(["house", "home"]);

  await fillEntry(user, { translations: ["household"] });
  await save(user);
  await expectClosedSheet(() => editButton("casa"));
  // The edit form took the first form's history entry, so one step back was
  // enough, and Forward finds the edit form.
  expect(url()).toBe(`/glossary?id=${id}`);
  expect(terms()).toEqual(["casa"]);
  expect(card("casa").getByText("household")).toBeTruthy();
  history.forward();
  await screen.findByRole("dialog", { name: "Edit entry" });
});

test("from a sheet that a link opened, the existing entry's form closes without leaving the glossary", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  // Where the person was before they followed the link.
  history.pushState(null, "", "/");
  await openRoute(`/glossary?id=${id}&sheet=new-entry`);
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, casa);
  await save(user);
  await screen.findByRole("alert");
  await followDuplicateLink(user);
  const back = vi.spyOn(history, "back");

  await user.keyboard("{Escape}");

  await expectClosedSheet(() => editButton("casa"));
  expect(url()).toBe(`/glossary?id=${id}`);
  expect(back).not.toHaveBeenCalled();
});

test("an entry can't be renamed to another one's term, and the link edits that one", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await addEntry(id, { term: "mela", translations: ["apple"] });
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "mela");
  await fillEntry(user, { term: "Casa " });

  await save(user);

  await screen.findByRole("alert");
  expect(errorAt("Term")).toBe(duplicate);

  await followDuplicateLink(user);
  expect(itemValues("Translation")).toEqual(["house", "home"]);
  expect(errorAt("Term")).toBeUndefined();
  await user.keyboard("{Escape}");
  await expectClosedSheet(() => editButton("casa"));
  expect(terms()).toEqual(["casa", "mela"]);
});

test("the same term can be in two glossaries", async () => {
  const user = userEvent.setup();
  await addEntry(await createGlossary("Verbs"), casa);
  const id = await createGlossary("Nouns");
  await openRoute(`/glossary?id=${id}&sheet=new-entry`);
  await screen.findByRole("dialog", { name: "New entry" });

  await fillEntry(user, casa);
  await save(user);

  await editButton("casa");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a term is free again once its entry is renamed", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  await fillEntry(user, { term: "mela" });
  await save(user);
  await expectClosedSheet(() => editButton("mela"));

  await expect(addEntry(id, { term: "casa" })).resolves.toBeUndefined();
  await expect(addEntry(id, { term: "MELA" })).rejects.toThrow(
    "duplicate-term",
  );
});

test("a link to an entry's edit form opens it, and closing it leaves the glossary", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  const page = await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  const link = url();
  page.unmount();

  await openRoute(link);
  await screen.findByRole("dialog", { name: "Edit entry" });
  expect(field("Term").value).toBe("casa");
  await user.keyboard("{Escape}");

  await expectClosedSheet(() => editButton("casa"));
  expect(url()).toBe(`/glossary?id=${id}`);
});

test("a link to edit an entry that isn't here says so, and opens no form", async () => {
  const user = userEvent.setup();
  const other = await createGlossary("Verbs");
  await addEntry(other, { term: "andare" });
  const page = await openRoute(`/glossary?id=${other}`);
  await openEdit(user, "andare");
  const inAnotherGlossary = new URLSearchParams(location.search).get("entry");
  page.unmount();
  const id = await createGlossary();
  await addEntry(id, casa);

  for (const entry of [
    "&entry=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11",
    `&entry=${inAnotherGlossary}`,
    "&entry=not-an-id",
    "",
  ]) {
    const { unmount } = await openRoute(
      `/glossary?id=${id}&sheet=edit${entry}`,
    );
    expect(await screen.findByText("This entry isn't here")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "casa" })).toBeTruthy();
    await expectNoAxeViolations();
    unmount();
  }

  // The notice is about that link only.
  await openRoute(`/glossary?id=${id}&sheet=edit`);
  await openEdit(user, "casa");
  expect(screen.queryByText("This entry isn't here")).toBeNull();
});

test.each([
  {
    sheet: "New entry",
    open: async (user: UserEvent) => {
      await user.click(screen.getByRole("button", { name: "New entry" }));
      await fillEntry(user, { term: "mela", translations: ["apple"] });
    },
    opener: "New entry",
  },
  {
    sheet: "another entry's form",
    open: async (user: UserEvent) => {
      await openEdit(user, "casa");
      await fillEntry(user, { note: "Changed" });
    },
    opener: "Edit casa",
  },
])(
  "the notice doesn't come back once $sheet is saved",
  async ({ open, opener }) => {
    const user = userEvent.setup();
    const id = await createGlossary();
    await addEntry(id, casa);
    await openRoute(
      `/glossary?id=${id}&sheet=edit&entry=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11`,
    );
    await screen.findByText("This entry isn't here");

    await open(user);
    await save(user);

    await expectClosedSheet(() =>
      screen.findByRole("button", { name: opener }),
    );
    expect(url()).toBe(`/glossary?id=${id}`);
    expect(screen.queryByText("This entry isn't here")).toBeNull();
  },
);

test("an entry deleted while it is being edited closes its form, saying so", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  const { Dexie } = await import("dexie");
  const otherTab = await new Dexie("dictio").open();

  await act(() =>
    otherTab.transaction("rw", "entries", () =>
      otherTab.table("entries").clear(),
    ),
  );
  otherTab.close();

  expect(await screen.findByText("This entry isn't here")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();

  // The next sheet takes over the gone form's history entry.
  const entries = history.length;
  await user.click(screen.getByRole("button", { name: "New entry" }));
  await screen.findByRole("dialog", { name: "New entry" });
  expect(history.length).toBe(entries);
  await user.keyboard("{Escape}");
  await expectClosedSheet(() =>
    screen.findByRole("button", { name: "New entry" }),
  );
  expect(url()).toBe(`/glossary?id=${id}`);
  expect(screen.queryByText("This entry isn't here")).toBeNull();
});

test("saving an edit to an entry just deleted in another tab doesn't bring it back", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  await fillEntry(user, { term: "mela" });
  const { Dexie } = await import("dexie");
  const otherTab = await new Dexie("dictio").open();
  const finishOtherWrite = await keepDatabaseBusy();
  // Queued ahead of the save, so the form is still open when Save is tapped.
  const deleted = otherTab.transaction("rw", "glossaries", "entries", () =>
    otherTab.table("entries").clear(),
  );

  await save(user);
  finishOtherWrite();
  await act(() => deleted);
  // Reading waits for the save, which was queued before it.
  const left = await otherTab.transaction("r", "entries", () =>
    otherTab.table("entries").count(),
  );
  otherTab.close();

  expect(left).toBe(0);
  expect(await screen.findByText("No entries yet")).toBeTruthy();
});

test("an edit that finishes after its form was closed leaves the next one open", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await addEntry(id, casa);
  await addEntry(id, { term: "mela" });
  await openRoute(`/glossary?id=${id}`);
  await openEdit(user, "casa");
  await fillEntry(user, { term: "zia" });
  const finishOtherWrite = await keepDatabaseBusy();

  await save(user);
  await user.keyboard("{Escape}");
  await expectClosedSheet(() => editButton("casa"));
  await openEdit(user, "mela");
  finishOtherWrite();

  await screen.findByRole("heading", { name: "zia", hidden: true });
  // Long enough for the sheet to close, if it were going to.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(field("Term").value).toBe("mela");
});
