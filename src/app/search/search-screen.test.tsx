import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  card,
  field,
  fillEntry,
  itemValues,
  press,
  save,
  terms,
} from "@/test/entry-form";
import { fakeListEnd, scrollNearBottom } from "@/test/list-end";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

const PROMPT =
  "Find an entry by its term, translations, tags, note or example sentences.";

const url = () => location.pathname + location.search;

const searchField = () =>
  screen.findByRole<HTMLInputElement>("searchbox", {
    name: "Search every glossary",
  });

/** What the screen says about the results, which screen readers announce. */
const message = () =>
  within(screen.getByRole("main")).getByRole("status").textContent;

/** Opens search and types a query. */
async function searchFor(user: UserEvent, query: string) {
  await openRoute("/search");
  await user.type(await searchField(), query);
}

async function expectResults(expected: string[]) {
  await waitFor(() => expect(terms()).toEqual(expected));
}

test.each([
  { from: "home", start: () => "/" },
  { from: "a glossary", start: (id: string) => `/glossary?id=${id}` },
])(
  "search opens from $from with its field focused, a prompt and no +",
  async ({ start }) => {
    const user = userEvent.setup();
    await openRoute(start(await saveGlossary([{ term: "casa" }])));

    await user.click(
      await screen.findByRole("link", { name: "Search every glossary" }),
    );

    const field = await searchField();
    expect(url()).toBe("/search");
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe("");
    expect(message()).toBe(PROMPT);
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    await expectNoAxeViolations();

    await user.click(
      screen.getByRole("link", { name: "Back to your glossaries" }),
    );
    await screen.findByRole("heading", { name: "Your glossaries" });
  },
);

const caffe = {
  term: "caffè",
  translations: ["coffee", "café"],
  exampleSentences: ["Un caffè, per favore."],
  note: "Also the place.",
  tags: ["Drinks", "bar"],
};
const the = {
  term: "tè",
  translations: ["tea"],
  exampleSentences: ["Bevo il tè al bar."],
  note: "",
  tags: ["drinks"],
};

test.each([
  { query: "cafe", why: "without its accent" },
  { query: "CAFÉ", why: "in another case" },
  { query: "cafe\u0301", why: "with its accent typed apart" },
  { query: "affe", why: "from the middle of a word" },
  { query: "caffe favore", why: "words from two fields" },
  { query: "coffee café", why: "words from two translations" },
  { query: " place   drinks ", why: "words in any order and spacing" },
])("$query finds an entry: $why", async ({ query }) => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);

  await searchFor(user, query);

  await expectResults(["caffè"]);
  expect(message()).toBe("1 entry found");
  await expectNoAxeViolations();
});

test("results follow each keystroke, across glossaries, and every word has to match", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe], "Trip to Rome");
  await saveGlossary([the], "Drinks");

  await searchFor(user, "bar");
  await expectResults(["caffè", "tè"]);
  expect(message()).toBe("2 entries found");

  await user.keyboard(" te");
  await expectResults(["tè"]);

  await user.keyboard("q");
  await expectResults([]);
  expect(message()).toBe("No entries found");
  await expectNoAxeViolations();

  await user.clear(await searchField());
  expect(message()).toBe(PROMPT);
  await user.keyboard("  ");
  expect(message()).toBe(PROMPT);
  expect(terms()).toEqual([]);
});

test("a capital and a small letter match even where they differ in form", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "κόσμος" }, { term: "straße" }]);

  await searchFor(user, "ΚΟΣ");
  await expectResults(["κόσμος"]);

  await user.clear(await searchField());
  await user.keyboard("STRASSE");
  await expectResults(["straße"]);
});

test("results go by the best field matched, then alphabetically, each entry once", async () => {
  const user = userEvent.setup();
  await saveGlossary([
    { term: "a", exampleSentences: ["A home away from home."] },
    { term: "b", note: "Said at home." },
    { term: "c", tags: ["home"] },
    { term: "d", translations: ["house", "home"] },
    { term: "homework" },
  ]);
  await saveGlossary(
    [
      { term: "à", exampleSentences: ["Not at home."] },
      { term: "bb", note: "Home." },
      { term: "cc", tags: ["Home"], note: "home" },
      { term: "D-day", translations: ["home"] },
      {
        term: "at home",
        translations: ["home"],
        exampleSentences: ["home"],
        note: "home",
        tags: ["home"],
      },
    ],
    "Everywhere",
  );

  await searchFor(user, "home");

  await expectResults(
    // Term, translation, tag, note, example sentence.
    ["at home", "homework", "d", "D-day", "c", "cc", "b", "bb", "a", "à"],
  );
});

test("with more words, the best field that any of them matched counts", async () => {
  const user = userEvent.setup();
  await saveGlossary([
    { term: "abito", translations: ["dress"], note: "Of a monk." },
    { term: "monaco", translations: ["monk"], note: "In his dress." },
    { term: "monk", note: "The dress code." },
  ]);

  await searchFor(user, "monk dress");

  await expectResults(["monk", "abito", "monaco"]);
});

const button = (name: string) => screen.findByRole("button", { name });

/** No sheet is open, and focus is on what this finds. */
async function expectFocusOn(find: () => Promise<HTMLElement>) {
  const target = await find();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(target));
}

async function openEdit(user: UserEvent, term: string) {
  await user.click(await button(`Edit ${term}`));
  await screen.findByRole("dialog", { name: "Edit entry" });
}

test("a result is the entry's full card, with the name of its glossary", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe], "Trip to Rome");
  await saveGlossary([{ term: "Caffè corretto" }], "Drinks");

  await searchFor(user, "caffe");

  await expectResults(["caffè", "Caffè corretto"]);
  const part = (term: string, name: string) =>
    card(term).getByRole("group", { name }).textContent;
  expect(part("caffè", "Glossary")).toBe("Trip to Rome");
  expect(part("Caffè corretto", "Glossary")).toBe("Drinks");
  expect(part("caffè", "Translations")).toBe("coffeecafé");
  expect(part("caffè", "Example sentences")).toBe("Un caffè, per favore.");
  expect(part("caffè", "Note")).toBe("Also the place.");
  expect(part("caffè", "Tags")).toBe("Drinksbar");
  await expectNoAxeViolations();
});

test("editing a result keeps the query, which the URL never has", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe]);
  await saveGlossary([the], "Drinks");
  await searchFor(user, "bar");
  expect(url()).toBe("/search");

  await openEdit(user, "tè");
  expect(url()).toMatch(/^\/search\?sheet=edit&entry=[\da-f-]{36}$/);
  await expectNoAxeViolations();
  await fillEntry(user, { note: "Hot." });
  await save(user);

  await expectFocusOn(() => button("Edit tè"));
  expect(await card("tè").findByText("Hot.")).toBeTruthy();
  expect(url()).toBe("/search");
  expect((await searchField()).value).toBe("bar");
  expect(terms()).toEqual(["caffè", "tè"]);
});

test("an edit after which the entry no longer matches gives the field focus", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);
  await searchFor(user, "bar");

  await openEdit(user, "tè");
  await fillEntry(user, { exampleSentences: ["Bevo il tè."] });
  await save(user);

  await expectResults(["caffè"]);
  await expectFocusOn(searchField);
});

// As when the results only change after the form has closed.
test("a card that goes just after its edit form closed gives the field its focus", async () => {
  const user = userEvent.setup();
  const glossaryId = await saveGlossary([caffe, the]);
  await searchFor(user, "bar");
  await openEdit(user, "tè");
  const id = new URLSearchParams(location.search).get("entry") ?? "";
  await user.keyboard("{Escape}");
  await expectFocusOn(() => button("Edit tè"));

  vi.resetModules();
  const otherTab = await import("@/lib/storage");
  await act(() =>
    otherTab.saveEntry({ glossaryId, ...the, exampleSentences: [] }, id),
  );

  await expectResults(["caffè"]);
  await expectFocusOn(searchField);
});

test("a term that exists leads to its entry's edit form without leaving search", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);
  await searchFor(user, "tea");
  await openEdit(user, "tè");
  await fillEntry(user, { term: "Caffè" });
  await save(user);

  await user.click(
    await screen.findByRole("link", { name: "Edit the existing entry" }),
  );
  await waitFor(() =>
    expect(itemValues("Translation")).toEqual(["coffee", "café"]),
  );
  expect(field("Term").value).toBe("caffè");
  await user.keyboard("{Escape}");

  // The entry just edited isn't among the results, so it has no button.
  await expectFocusOn(searchField);
  expect(url()).toBe("/search");
  expect(terms()).toEqual(["tè"]);
});

test("a reload with an edit form open reopens it, with nothing searched for", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe]);
  await openRoute("/search");
  await user.type(await searchField(), "caffe");
  await openEdit(user, "caffè");
  const link = url();
  cleanup();

  await openRoute(link);
  const sheet = await screen.findByRole("dialog", { name: "Edit entry" });
  await waitFor(() =>
    expect(sheet.contains(document.activeElement)).toBe(true),
  );
  expect(field("Term").value).toBe("caffè");
  await user.keyboard("{Escape}");

  await expectFocusOn(searchField);
  expect(message()).toBe(PROMPT);
  expect(url()).toBe("/search");
});

test("a link to edit an entry that isn't here says so", async () => {
  await saveGlossary([caffe]);

  await openRoute(
    "/search?sheet=edit&entry=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11",
  );

  expect(await screen.findByText("This entry isn't here")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  await expectNoAxeViolations();
});

test("deleting a result keeps the query, and Undo brings it back in its place", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the, { term: "bar" }]);
  await searchFor(user, "bar");
  await expectResults(["bar", "caffè", "tè"]);

  await press(user, "Delete caffè");
  await expectResults(["bar", "tè"]);
  await expectFocusOn(() => button("Undo"));
  expect(message()).toBe("2 entries found");
  await expectNoAxeViolations();

  await press(user, "Undo");
  await expectResults(["bar", "caffè", "tè"]);
  await expectFocusOn(() => button("Edit caffè"));
  expect((await searchField()).value).toBe("bar");
  expect(url()).toBe("/search");
});

test.each([
  // "un bar" is first for its rank, not its term.
  { deleted: "caffè", next: "Edit tè" },
  { deleted: "tè", next: "Edit caffè" },
])(
  "dismissing the bar after deleting $deleted gives a neighbour focus",
  async ({ deleted, next }) => {
    const user = userEvent.setup();
    await saveGlossary([caffe, the, { term: "un bar" }]);
    await searchFor(user, "bar");
    await expectResults(["un bar", "caffè", "tè"]);
    await press(user, `Delete ${deleted}`);

    await user.click(await button("Dismiss"));

    await expectFocusOn(() => button(next));
  },
);

test("closing the bar gives the field focus when the entry isn't in the results", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);
  await searchFor(user, "coffee");

  await user.click(await button("Delete caffè"));
  await screen.findByText("No entries found");
  await user.click(await button("Dismiss"));
  await expectFocusOn(searchField);

  await user.clear(await searchField());
  await user.keyboard("tea");
  await user.click(await button("Delete tè"));
  await user.click(await button("Undo"));
  await user.click(await button("Delete tè"));
  await user.clear(await searchField());
  await user.keyboard("coffee");
  await user.click(await button("Undo"));
  await expectFocusOn(searchField);
  expect(terms()).toEqual([]);

  await saveGlossary([{ term: "zia", note: "coffee" }], "Family");
  await user.clear(await searchField());
  await user.keyboard("tea");
  await user.click(await button("Delete tè"));
  await user.clear(await searchField());
  await user.keyboard("coffee");
  await expectResults(["zia"]);
  await user.click(await button("Dismiss"));
  await expectFocusOn(searchField);
});

test("results come 50 at a time, and a new query starts from the first ones", async () => {
  fakeListEnd();
  const user = userEvent.setup();
  const numbered = Array.from({ length: 60 }, (_, index) => ({
    term: `term ${String(index + 1).padStart(2, "0")}`,
    translations: ["word"],
  }));
  await saveGlossary(numbered);
  const firstTerms = (count: number) =>
    numbered.slice(0, count).map(({ term }) => term);

  await searchFor(user, "ter");
  await expectResults(firstTerms(50));
  expect(message()).toBe("60 entries found");
  await scrollNearBottom();
  expect(terms()).toEqual(firstTerms(60));

  await user.keyboard("m");
  await expectResults(firstTerms(50));
});

test("search stays current with changes made in another tab", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe]);
  await searchFor(user, "bar");
  await expectResults(["caffè"]);

  // Another tab: the storage module again, with a connection of its own.
  vi.resetModules();
  await act(() => saveGlossary([the], "Drinks"));

  await expectResults(["caffè", "tè"]);
  expect(card("tè").getByText("Drinks")).toBeTruthy();
});
