import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import {
  errorAt,
  field,
  fillEntry,
  save,
  terms,
  type EntryValues,
} from "@/test/entry-form";
import { openRoute } from "@/test/routes";

async function createGlossary({
  firstLanguage = "it",
  destinationLanguage = "en",
} = {}) {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name: "My glossary",
    firstLanguage,
    destinationLanguage,
  });
  if (!created.ok) throw new Error(created.error);
  return created.id;
}

function plusButton() {
  return screen.findByRole("button", { name: "New entry" });
}

/** Opens the New entry sheet from the glossary's + button. */
async function openNewEntry(user: UserEvent) {
  await user.click(await plusButton());
  return screen.findByRole("dialog", { name: "New entry" });
}

/** The sheet has gone, and focus is back on the + button. */
async function expectClosedSheet() {
  const plus = await plusButton();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(plus));
}

/** Adds an entry from the glossary screen, as a person does. */
async function addEntry(user: UserEvent, values: EntryValues) {
  await openNewEntry(user);
  await fillEntry(user, values);
  await save(user);
  await expectClosedSheet();
}

test("+ opens New entry over the glossary, and saving shows the entry as a card", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);

  const sheet = await openNewEntry(user);

  expect(location.pathname + location.search).toBe(
    `/glossary?id=${id}&sheet=new-entry`,
  );
  await waitFor(() => expect(document.activeElement).toBe(field("Term")));
  expect(sheet.contains(document.activeElement)).toBe(true);
  await expectNoAxeViolations();

  await fillEntry(user, { term: "  casa ", translations: [" house  "] });
  await save(user);

  const card = await screen.findByRole("listitem");
  expect(
    within(card).getByRole("heading", { level: 2, name: "casa" }),
  ).toBeTruthy();
  expect(within(card).getByText("house")).toBeTruthy();
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);
  await expectNoAxeViolations();
});

test("terms and translations are marked with their language and direction", async () => {
  const user = userEvent.setup();
  const id = await createGlossary({
    firstLanguage: "ar",
    destinationLanguage: "en",
  });
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);

  // While typing too, for the caret and the spelling checker.
  expect(languageOf(field("Term"))).toEqual({ lang: "ar", dir: "rtl" });
  expect(languageOf(field("Translation 1"))).toEqual({
    lang: "en",
    dir: "ltr",
  });

  await fillEntry(user, { term: "بيت", translations: ["house"] });
  await save(user);

  const term = await screen.findByRole("heading", { name: "بيت" });
  expect(languageOf(term)).toEqual({ lang: "ar", dir: "rtl" });
  expect(languageOf(screen.getByText("house"))).toEqual({
    lang: "en",
    dir: "ltr",
  });
});

function languageOf({ lang, dir }: HTMLElement) {
  return { lang, dir };
}

test("entries are alphabetical by term, and counted on the glossary and on home", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  const page = await openRoute(`/glossary?id=${id}`);
  expect(await screen.findByText("No entries yet")).toBeTruthy();
  expect(screen.getByText(/Tap \+/)).toBeTruthy();

  await addEntry(user, { term: "zucca", translations: ["pumpkin"] });
  expect(await screen.findByText("1 entry")).toBeTruthy();
  expect(screen.queryByText("No entries yet")).toBeNull();
  await addEntry(user, { term: "Mela", translations: ["apple"] });
  await addEntry(user, { term: "è", translations: ["is"] });
  await addEntry(user, { term: "dove", translations: ["where"] });

  await waitFor(() => expect(terms()).toEqual(["dove", "è", "Mela", "zucca"]));
  expect(screen.getByText("4 entries")).toBeTruthy();

  page.unmount();
  await openRoute("/");
  expect(await screen.findByText("4 entries")).toBeTruthy();
});

test.each([
  {
    problem: "an empty term and translation",
    values: { term: "", translations: [""] },
    errors: { term: "Enter a term.", translation: "Enter a translation." },
  },
  {
    problem: "a blank term",
    values: { term: "   ", translations: ["house"] },
    errors: { term: "Enter a term.", translation: undefined },
  },
  {
    problem: "a blank translation",
    values: { term: "casa", translations: ["   "] },
    errors: { term: undefined, translation: "Enter a translation." },
  },
  {
    problem: "a too long term",
    values: { term: "a".repeat(201), translations: ["house"] },
    errors: {
      term: "The term is too long. Use 200 characters or fewer.",
      translation: undefined,
    },
  },
  {
    problem: "a too long translation",
    values: { term: "casa", translations: ["a".repeat(201)] },
    errors: {
      term: undefined,
      translation: "The translation is too long. Use 200 characters or fewer.",
    },
  },
])(
  "$problem is refused at its field, saving nothing",
  async ({ values, errors }) => {
    const user = userEvent.setup();
    const id = await createGlossary();
    await openRoute(`/glossary?id=${id}`);
    await openNewEntry(user);
    await fillEntry(user, values);

    await save(user);

    await screen.findAllByRole("alert");
    expect({
      term: errorAt("Term"),
      translation: errorAt("Translation 1"),
    }).toEqual(errors);
    expect(field("Term").value).toBe(values.term);
    await expectNoAxeViolations();
    await user.keyboard("{Escape}");
    await expectClosedSheet();
    expect(screen.getByText("No entries yet")).toBeTruthy();
  },
);

test("a term and a translation can be 200 characters long, not counting the spaces around them", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);

  await addEntry(user, {
    term: ` ${"a".repeat(200)} `,
    translations: [` ${"b".repeat(200)} `],
  });

  await waitFor(() => expect(terms()).toEqual(["a".repeat(200)]));
  expect(screen.getByText("b".repeat(200))).toBeTruthy();
});

test.each([
  { way: "Back", close: () => Promise.resolve(history.back()) },
  { way: "Escape", close: () => userEvent.keyboard("{Escape}") },
])("$way closes the sheet, back to the glossary", async ({ close }) => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);

  await close();

  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);
});

test("a link to a glossary's New entry sheet opens it, and saving stays on the glossary", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}&sheet=new-entry`);
  await screen.findByRole("dialog", { name: "New entry" });

  await fillEntry(user, { term: "casa", translations: ["house"] });
  await save(user);

  await expectClosedSheet();
  expect(terms()).toEqual(["casa"]);
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);
});

test("a failed save keeps what was typed, and trying again saves it", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await addEntry(user, { term: "casa", translations: ["house"] });
  await openNewEntry(user);
  await fillEntry(user, { term: "mela", translations: ["apple"] });
  const add = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementation(() => {
      throw new DOMException("The disk is full", "QuotaExceededError");
    });

  await save(user);

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't save. Your changes are still here. Try again, or export your data.",
  );
  expect(screen.getByRole("dialog", { name: "New entry" })).toBeTruthy();
  expect(field("Term").value).toBe("mela");
  expect(field("Translation 1").value).toBe("apple");
  await expectNoAxeViolations();

  add.mockRestore();
  await save(user);
  await expectClosedSheet();
  await waitFor(() => expect(terms()).toEqual(["casa", "mela"]));
});

test("tapping Save again while it saves adds one entry", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);
  await fillEntry(user, { term: "casa", translations: ["house"] });
  const finishOtherWrite = await keepDatabaseBusy();
  // Held back, so that what a second save would say has time to show.
  const back = vi.spyOn(history, "back").mockImplementation(() => {});

  const saveButton = screen.getByRole("button", { name: "Save" });
  fireEvent.click(saveButton);
  fireEvent.click(saveButton);
  finishOtherWrite();
  await waitFor(() => expect(back).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 100));

  // A second save would find the term taken, by the first one.
  expect(screen.queryByRole("alert")).toBeNull();
  back.mockRestore();
  history.back();
  await expectClosedSheet();
  expect(terms()).toEqual(["casa"]);
});

test("tapping Save again while the sheet closes adds one entry", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);
  await fillEntry(user, { term: "casa", translations: ["house"] });
  // Going back takes a browser a moment, which this makes longer.
  const back = vi.spyOn(history, "back").mockImplementation(() => {});

  await save(user);
  await waitFor(() => expect(back).toHaveBeenCalled());
  await save(user);
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(screen.queryByRole("alert")).toBeNull();
  back.mockRestore();
  history.back();

  await expectClosedSheet();
  expect(terms()).toEqual(["casa"]);
});

test("a save that finishes after its sheet was closed leaves the next one open", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);
  await fillEntry(user, { term: "casa", translations: ["house"] });
  const finishOtherWrite = await keepDatabaseBusy();

  await save(user);
  await user.keyboard("{Escape}");
  await expectClosedSheet();
  await openNewEntry(user);
  await user.type(field("Term"), "mela");
  finishOtherWrite();

  // Hidden behind the sheet, the glossary lists the entry once it is saved.
  await screen.findByRole("heading", { name: "casa", hidden: true });
  // Long enough for the sheet to close, if it were going to.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(field("Term").value).toBe("mela");
});

test("an entry isn't saved to a glossary deleted meanwhile", async () => {
  const user = userEvent.setup();
  const id = await createGlossary();
  await openRoute(`/glossary?id=${id}`);
  await openNewEntry(user);
  await fillEntry(user, { term: "casa", translations: ["house"] });
  const finishOtherWrite = await keepDatabaseBusy();
  const { deleteGlossary } = await import("@/lib/storage");
  const deleted = deleteGlossary(id);

  await save(user);
  finishOtherWrite();
  await deleted;
  await screen.findByRole("heading", { name: "This glossary isn't here" });

  // An entry left behind would turn up in a glossary with the same id.
  vi.spyOn(crypto, "randomUUID").mockReturnValue(
    id as ReturnType<typeof crypto.randomUUID>,
  );
  await createGlossary();
  expect(await screen.findByText("0 entries")).toBeTruthy();
});

/** jsdom has no storage manager. This one answers as a browser might. */
function answerPersistWith(answer: () => Promise<boolean>) {
  const persist = vi.fn(answer);
  Object.defineProperty(navigator, "storage", {
    configurable: true,
    value: { persist },
  });
  return persist;
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "storage");
});

test.each([
  { answer: "yes", persist: () => Promise.resolve(true) },
  { answer: "no", persist: () => Promise.resolve(false) },
  {
    answer: "an error",
    persist: () => Promise.reject(new TypeError("Not allowed")),
  },
  // Firefox asks the person, who may take their time.
  { answer: "nothing yet", persist: () => new Promise<boolean>(() => {}) },
])(
  "the first entry saved asks the browser to keep the data, never showing its answer: $answer",
  async ({ persist }) => {
    const user = userEvent.setup();
    const asked = answerPersistWith(persist);
    const id = await createGlossary();
    await openRoute(`/glossary?id=${id}`);
    await openNewEntry(user);
    const add = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(() => {
        throw new DOMException("The disk is full", "QuotaExceededError");
      });
    await fillEntry(user, { term: "casa", translations: ["house"] });
    await save(user);
    await screen.findByRole("alert");
    expect(asked).not.toHaveBeenCalled();

    add.mockRestore();
    await save(user);
    await expectClosedSheet();
    expect(terms()).toEqual(["casa"]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(asked).toHaveBeenCalledTimes(1);

    await addEntry(user, { term: "mela", translations: ["apple"] });
    expect(asked).toHaveBeenCalledTimes(1);
  },
);
