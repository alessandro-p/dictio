import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { holdListAfterDelete, keepDatabaseBusy } from "@/test/busy-database";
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

/** The search's own field, which says whether it is in one glossary. */
const searchField = (scope: "every" | "this" = "every") =>
  screen.findByRole<HTMLInputElement>("searchbox", {
    name: `Search ${scope} glossary`,
  });

/** The field of a filter, which holds what the person chose. */
const picker = (name: "Glossary" | "Tag") =>
  screen.findByRole<HTMLInputElement>("combobox", { name });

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

test("search opens from home with its field focused, a prompt and no +", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  await openRoute("/");

  await user.click(
    await screen.findByRole("link", { name: "Search every glossary" }),
  );

  const field = await searchField();
  expect(url()).toBe("/search");
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe("");
  expect(message()).toBe(PROMPT);
  expect(screen.queryByRole("listitem")).toBeNull();
  expect((await picker("Glossary")).value).toBe("");
  expect((await picker("Tag")).value).toBe("");
  expect(screen.queryByRole("button")).toBeNull();
  await expectNoAxeViolations();

  await user.click(
    screen.getByRole("link", { name: "Back to your glossaries" }),
  );
  await screen.findByRole("heading", { name: "Your glossaries" });
});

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

test.each([
  { language: "Greek", query: "κοσμος", term: "κόσμος" },
  { language: "Cyrillic", query: "елка", term: "ёлка" },
])("$language accents are ignored", async ({ query, term }) => {
  const user = userEvent.setup();
  await saveGlossary([{ term }]);

  await searchFor(user, query);

  await expectResults([term]);
});

test.each([
  { language: "Hindi", query: "की", other: "क" },
  { language: "Thai", query: "กี", other: "กา" },
  { language: "Japanese", query: "かき", other: "かぎ" },
  { language: "Japanese", query: "かぎ", other: "かき" },
  // Decomposed, கொ is கெ and another mark.
  { language: "Tamil", query: "கெ", other: "கொ" },
])(
  "$language marks count: $query doesn't find $other",
  async ({ query, other }) => {
    const user = userEvent.setup();
    await saveGlossary([{ term: query }, { term: other }]);

    await searchFor(user, query);

    await expectResults([query]);
  },
);

test("a mark that counts matches whether typed apart or as one character", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "かぎ" }]);

  await searchFor(user, "かき\u3099");

  await expectResults(["かぎ"]);
});

test("a Korean syllable finds one that adds a final consonant to it", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "한국" }]);

  await searchFor(user, "하");

  await expectResults(["한국"]);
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

/** Opens search from inside a glossary. */
async function searchFrom(user: UserEvent, glossaryId: string) {
  await openRoute(`/glossary?id=${glossaryId}`);
  await user.click(
    await screen.findByRole("link", { name: "Search this glossary" }),
  );
}

test("search opened from a glossary is filtered to it until the filter is cleared", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([caffe, { term: "casa" }], "Trip to Rome");
  await saveGlossary([the], "Drinks");

  await searchFrom(user, id);

  // Without a query, everything in the glossary.
  await expectResults(["caffè", "casa"]);
  expect(message()).toBe("2 entries found");
  expect((await picker("Glossary")).value).toBe("Trip to Rome");
  expect(document.activeElement).toBe(await searchField("this"));
  expect(url()).toBe("/search");
  await expectNoAxeViolations();

  await user.keyboard("bar");
  await expectResults(["caffè"]);

  await user.click(await button("Clear glossary filter"));
  await expectResults(["caffè", "tè"]);
  expect((await picker("Glossary")).value).toBe("");
  await user.clear(await searchField());
  expect(message()).toBe(PROMPT);
  expect(url()).toBe("/search");
});

test("search opened from a glossary says it is loading until its entries are read", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([caffe]);
  await openRoute(`/glossary?id=${id}`);
  const link = await screen.findByRole("link", {
    name: "Search this glossary",
  });
  const finish = await keepDatabaseBusy("entries");

  await user.click(link);

  await searchField("this");
  // Not the prompt: without a query, the glossary's entries are on their way.
  expect(message()).toBe("Loading your entries…");

  finish();
  await expectResults(["caffè"]);
});

test("search opened from home after a glossary's isn't filtered", async () => {
  const user = userEvent.setup();
  await searchFrom(user, await saveGlossary([caffe]));
  await expectResults(["caffè"]);

  await user.click(
    screen.getByRole("link", { name: "Back to your glossaries" }),
  );
  await user.click(
    await screen.findByRole("link", { name: "Search every glossary" }),
  );

  expect((await picker("Glossary")).value).toBe("");
  expect(message()).toBe(PROMPT);
});

/** What the open picker offers, in order. */
const options = () =>
  screen.queryAllByRole("option").map(({ textContent }) => textContent);

/** The parts of an entry's card that stand out as what the query matched. */
const highlights = (term: string) =>
  card(term)
    .queryAllByRole("mark")
    .map(({ textContent }) => textContent);

/** Opens a filter's picker and chooses one of its options. */
async function choose(
  user: UserEvent,
  filter: "Glossary" | "Tag",
  option: string,
) {
  await user.click(await picker(filter));
  await user.click(await screen.findByRole("option", { name: option }));
}

test("choosing a glossary or a tag lists every entry in it, without a query", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, { term: "casa" }], "Trip to Rome");
  await saveGlossary([the, { term: "zia", tags: ["family"] }], "At home");
  await openRoute("/search");

  // Entries differ in how they write it.
  await choose(user, "Tag", "drinks");
  await expectResults(["caffè", "tè"]);
  expect((await picker("Tag")).value).toBe("drinks");
  expect(url()).toBe("/search");
  await expectNoAxeViolations();

  await choose(user, "Glossary", "At home");
  await expectResults(["tè"]);

  await user.click(await button("Clear tag filter"));
  await expectResults(["tè", "zia"]);

  await choose(user, "Glossary", "Trip to Rome");
  await expectResults(["caffè", "casa"]);
  expect(url()).toBe("/search");
});

test("a query searches only what the filters leave", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, { term: "bar" }], "Trip to Rome");
  await saveGlossary([the], "At home");
  await searchFor(user, "bar");
  await expectResults(["bar", "caffè", "tè"]);

  await choose(user, "Tag", "drinks");
  await expectResults(["caffè", "tè"]);
  await choose(user, "Glossary", "At home");
  await expectResults(["tè"]);

  await user.type(await searchField("this"), "q");
  await expectResults([]);
  expect(message()).toBe("No entries found");
});

test("typing in the tag picker narrows the tags it offers", async () => {
  const user = userEvent.setup();
  await saveGlossary([
    { term: "a", tags: ["Travel", "café", "food"] },
    { term: "b", tags: ["travel", "Seafood"] },
  ]);
  await openRoute("/search");

  await user.click(await picker("Tag"));
  await screen.findByRole("listbox");
  // Alphabetical, and once however many entries have it.
  expect(options()).toEqual(["café", "food", "Seafood", "travel"]);
  await expectNoAxeViolations();

  await user.keyboard("FOOD");
  await waitFor(() => expect(options()).toEqual(["food", "Seafood"]));
  await user.clear(await picker("Tag"));
  await user.keyboard("cafe");
  await waitFor(() => expect(options()).toEqual(["café"]));
  await user.keyboard("x");
  expect(await screen.findByText("No tags found")).toBeTruthy();
  await expectNoAxeViolations();
});

test("a tag is chosen, and cleared again, without a mouse", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the, { term: "zia", tags: ["family"] }]);
  await openRoute("/search");
  await waitFor(async () =>
    expect(document.activeElement).toBe(await searchField()),
  );
  await picker("Tag");

  await user.tab();
  expect(document.activeElement).toBe(await picker("Glossary"));
  await user.tab();
  await user.keyboard("fam");
  await waitFor(() => expect(options()).toEqual(["family"]));
  await user.keyboard("{Enter}");
  await expectResults(["zia"]);
  expect(document.activeElement).toBe(await picker("Tag"));

  await user.clear(await picker("Tag"));
  await waitFor(() => expect(message()).toBe(PROMPT));
  expect(terms()).toEqual([]);
});

/** Opens search on three entries and chooses the tag that two of them have. */
async function chooseDrinks(user: UserEvent) {
  await saveGlossary([caffe, the, { term: "zia", tags: ["family"] }]);
  await openRoute("/search");
  await choose(user, "Tag", "drinks");
  await expectResults(["caffè", "tè"]);
}

test.each([
  {
    again: "after a click on the field, which has focus still",
    focus: async (user: UserEvent) => user.click(await picker("Tag")),
  },
  {
    again: "after a click on the field from elsewhere",
    focus: async (user: UserEvent) => {
      await user.click(await searchField());
      await user.click(await picker("Tag"));
    },
  },
  {
    again: "after a tap on the field",
    focus: async (user: UserEvent) => {
      await user.click(await searchField());
      await user.pointer({ keys: "[TouchA]", target: await picker("Tag") });
      // A tap opens it only after 100 ms, even once a tag has been chosen by
      // then. Nobody types and chooses that fast, but a test does.
      await screen.findByRole("listbox");
    },
  },
  {
    again: "after tabbing in",
    focus: async (user: UserEvent) => {
      await user.click(await searchField());
      await user.tab();
      await user.tab();
    },
  },
])("typing over a chosen tag $again searches the tags", async ({ focus }) => {
  const user = userEvent.setup();
  await chooseDrinks(user);

  await focus(user);
  await user.keyboard("fam");

  expect((await picker("Tag")).value).toBe("fam");
  await waitFor(() => expect(options()).toEqual(["family"]));
  await user.keyboard("{Enter}");
  await expectResults(["zia"]);
});

test.each([
  { typed: "dri", how: "part of its name" },
  { typed: "drinks", how: "its whole name" },
])(
  "typing straight on after Enter chose a tag by $how searches the tags",
  async ({ typed }) => {
    const user = userEvent.setup();
    await chooseDrinks(user);
    await user.click(await picker("Tag"));
    await user.keyboard(`${typed}{Enter}`);
    expect((await picker("Tag")).value).toBe("drinks");

    await user.keyboard("fam");

    expect((await picker("Tag")).value).toBe("fam");
    await waitFor(() => expect(options()).toEqual(["family"]));
  },
);

test.each([
  { leave: "{Escape}", how: "Escape" },
  { leave: "{Tab}", how: "Tab" },
  // The search typed is erased again, which isn't clearing the choice.
  { leave: "{Backspace>3}{Tab}", how: "erasing what was typed, then Tab" },
])("leaving a picker by $how keeps its choice", async ({ leave }) => {
  const user = userEvent.setup();
  await chooseDrinks(user);
  await user.click(await picker("Tag"));
  await user.keyboard("fam");

  await user.keyboard(leave);

  await waitFor(async () => expect((await picker("Tag")).value).toBe("drinks"));
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(terms()).toEqual(["caffè", "tè"]);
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

test.each([
  { query: "PLACE", part: "Note", marked: ["Also the place."] },
  {
    query: "perche",
    part: "Example sentences",
    marked: ["Perché un caffè?"],
  },
  { query: "drink", part: "Tags", marked: ["Drinks"] },
])(
  "a result matched on its $part has that highlighted",
  async ({ query, part, marked }) => {
    const user = userEvent.setup();
    await saveGlossary([
      {
        ...caffe,
        exampleSentences: ["Un caffè, per favore.", "Perché un caffè?"],
      },
    ]);

    await searchFor(user, query);

    await expectResults(["caffè"]);
    expect(highlights("caffè")).toEqual(marked);
    expect(
      within(card("caffè").getByRole("group", { name: part })).getAllByRole(
        "mark",
      ),
    ).toHaveLength(marked.length);
    await expectNoAxeViolations();
  },
);

test("each word highlights what it matched, and filters alone highlight nothing", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);

  await searchFor(user, "place bar");
  await expectResults(["caffè"]);
  expect(highlights("caffè")).toEqual(["Also the place.", "bar"]);

  // The term and translations show for themselves that they matched.
  await user.clear(await searchField());
  await user.keyboard("coffee");
  await expectResults(["caffè"]);
  expect(highlights("caffè")).toEqual([]);

  await user.clear(await searchField());
  await choose(user, "Tag", "drinks");
  await expectResults(["caffè", "tè"]);
  expect(highlights("caffè")).toEqual([]);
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

test("dismissing the bar while the deleted card is still listed gives a neighbour focus", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the, { term: "un bar" }]);
  await searchFor(user, "bar");
  await expectResults(["un bar", "caffè", "tè"]);
  const finish = await holdListAfterDelete(() => press(user, "Delete tè"));

  await user.click(await button("Dismiss"));
  expect(terms()).toEqual(["un bar", "caffè", "tè"]);
  finish();

  await expectResults(["un bar", "caffè"]);
  await expectFocusOn(() => button("Edit caffè"));
});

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

test("editing keeps the filters, and an entry they leave out can be edited too", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([caffe, { term: "casa" }]);
  await searchFrom(user, id);
  await choose(user, "Tag", "Drinks");
  await expectResults(["caffè"]);

  await openEdit(user, "caffè");
  expect(url()).toMatch(/^\/search\?sheet=edit&entry=[\da-f-]{36}$/);
  await fillEntry(user, { term: "casa" });
  await save(user);
  await user.click(
    await screen.findByRole("link", { name: "Edit the existing entry" }),
  );
  await waitFor(() =>
    expect(itemValues("Translation")).toEqual(["translation"]),
  );
  await fillEntry(user, { tags: ["drinks"] });
  await save(user);

  await expectResults(["caffè", "casa"]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect((await picker("Glossary")).value).toBe("Trip to Rome");
  expect((await picker("Tag")).value).toBe("Drinks");
});

// Without a result for it, the entry that the link leads to has to be read.
test("an entry that the filters leave out isn't said to be missing while it is read", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, { term: "casa" }]);
  await openRoute("/search");
  await choose(user, "Tag", "Drinks");
  await openEdit(user, "caffè");
  await fillEntry(user, { term: "casa" });
  await save(user);
  const link = await screen.findByRole("link", {
    name: "Edit the existing entry",
  });
  const finish = await keepDatabaseBusy("entries");

  await user.click(link);

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(screen.queryByText("This entry isn't here")).toBeNull();

  finish();
  await waitFor(() => expect(field("Term").value).toBe("casa"));
});

test("an edit that takes an entry out of the filter gives the field focus", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the]);
  await openRoute("/search");
  await choose(user, "Tag", "drinks");

  await openEdit(user, "tè");
  await fillEntry(user, { tags: ["hot"] });
  await save(user);

  await expectResults(["caffè"]);
  await expectFocusOn(searchField);
  await user.click(await picker("Tag"));
  await user.clear(await picker("Tag"));
  await waitFor(() => expect(options()).toEqual(["bar", "Drinks", "hot"]));
});

test("Undo brings a filtered result back in its place", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([caffe, { term: "casa" }, the]);
  await searchFrom(user, id);
  await expectResults(["caffè", "casa", "tè"]);

  await press(user, "Delete casa");
  await expectResults(["caffè", "tè"]);
  await press(user, "Undo");
  await expectResults(["caffè", "casa", "tè"]);
  await expectFocusOn(() => button("Edit casa"));

  await press(user, "Delete casa");
  await expectResults(["caffè", "tè"]);
  await user.click(await button("Dismiss"));
  await expectFocusOn(() => button("Edit tè"));
});

test("closing the bar gives the field focus when a filter leaves the entry out", async () => {
  const user = userEvent.setup();
  await saveGlossary([caffe, the, { term: "zia", tags: ["family"] }]);
  await openRoute("/search");
  await choose(user, "Tag", "drinks");

  await user.click(await button("Delete caffè"));
  await expectResults(["tè"]);
  await choose(user, "Tag", "family");
  await expectResults(["zia"]);
  await user.click(await button("Undo"));
  await expectFocusOn(searchField);
  expect(terms()).toEqual(["zia"]);

  await choose(user, "Tag", "drinks");
  await user.click(await button("Delete tè"));
  await choose(user, "Tag", "family");
  await expectResults(["zia"]);
  await user.click(await button("Dismiss"));
  await expectFocusOn(searchField);
});

test("a glossary deleted in another tab no longer filters the search", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([caffe]);
  await saveGlossary([the], "Drinks");
  await searchFrom(user, id);
  await expectResults(["caffè"]);

  vi.resetModules();
  const otherTab = await import("@/lib/storage");
  await act(() => otherTab.deleteGlossary(id));

  expect(await searchField()).toBeTruthy();
  await waitFor(() => expect(message()).toBe(PROMPT));
  expect((await picker("Glossary")).value).toBe("");
});

test("another filter starts from the first results again", async () => {
  fakeListEnd();
  const user = userEvent.setup();
  const numbered = Array.from({ length: 60 }, (_, index) => ({
    term: `term ${String(index + 1).padStart(2, "0")}`,
    tags: ["numbered"],
  }));
  await searchFrom(user, await saveGlossary(numbered));
  await waitFor(() => expect(terms()).toHaveLength(50));
  await scrollNearBottom();
  expect(terms()).toHaveLength(60);

  await choose(user, "Tag", "numbered");

  // Quick to look for. Reading 60 cards' terms again and again takes so long on
  // a slow machine that the app doesn't get to show the results in time.
  await waitFor(() => expect(screen.queryByText("term 60")).toBeNull());
  expect(terms()).toHaveLength(50);
  expect(message()).toBe("60 entries found");
});
