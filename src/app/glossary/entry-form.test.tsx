import { screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  addItem,
  card,
  errorAt,
  field,
  fillEntry,
  itemFields,
  itemValues,
  press,
  save,
} from "@/test/entry-form";
import { openRoute } from "@/test/routes";

/** A new entry's form, open over a glossary without entries. */
async function openNewEntry() {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name: "My glossary",
    firstLanguage: "ar",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  await openRoute(`/glossary?id=${created.id}&sheet=new-entry`);
  await screen.findByRole("dialog", { name: "New entry" });
}

/** Saves the form, and waits for the entry's card. */
async function saveAndClose(user: UserEvent) {
  await save(user);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await screen.findByRole("listitem");
}

/** The texts of a part of a card, such as its tags, in order. */
function textsIn(term: string, part: string) {
  const group = card(term).queryByRole("group", { name: part });
  return group && [...group.children].map(({ textContent }) => textContent);
}

test("an entry's card shows everything the form took, trimmed and without blanks", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await expectNoAxeViolations();

  await fillEntry(user, {
    term: "بيت",
    translations: [" house ", "", "home", "verse"],
    exampleSentences: ["  ", " هذا بيت كبير. ", "بيتي قريب."],
    note: "  Also a line\nof poetry. ",
    tags: ["Nouns", " home ", "nouns", "  ", "NOUNS"],
  });
  await expectNoAxeViolations();
  await saveAndClose(user);

  expect(textsIn("بيت", "Translations")).toEqual(["house", "home", "verse"]);
  expect(textsIn("بيت", "Example sentences")).toEqual([
    "هذا بيت كبير.",
    "بيتي قريب.",
  ]);
  expect(textsIn("بيت", "Note")).toEqual(["Also a line\nof poetry."]);
  expect(textsIn("بيت", "Tags")).toEqual(["Nouns", "home"]);
  await expectNoAxeViolations();
});

test("translations, example sentences, notes and tags are optional but for one translation", async () => {
  const user = userEvent.setup();
  await openNewEntry();

  await fillEntry(user, { term: "بيت", translations: ["house"] });
  await saveAndClose(user);

  expect(textsIn("بيت", "Translations")).toEqual(["house"]);
  expect(textsIn("بيت", "Example sentences")).toBeNull();
  expect(textsIn("بيت", "Note")).toBeNull();
  expect(textsIn("بيت", "Tags")).toBeNull();
});

const lists = [
  { item: "Translation", list: "Translations", key: "translations" },
  {
    item: "Example sentence",
    list: "Example sentences",
    key: "exampleSentences",
  },
  { item: "Tag", list: "Tags", key: "tags" },
];

test.each(lists)(
  "the items of $list can be moved and removed, and are saved in their order",
  async ({ item, list, key }) => {
    const user = userEvent.setup();
    const name = item.toLowerCase();
    await openNewEntry();
    await fillEntry(user, {
      term: "بيت",
      translations: ["house"],
      [key]: ["a", "b", "c", "d"],
    });

    await press(user, `Move ${name} 3 up`);
    expect(itemValues(item)).toEqual(["a", "c", "b", "d"]);
    await press(user, `Move ${name} 1 down`);
    expect(itemValues(item)).toEqual(["c", "a", "b", "d"]);
    await press(user, `Remove ${name} 2`);
    expect(itemValues(item)).toEqual(["c", "b", "d"]);
    await addItem(user, item);
    expect(itemValues(item)).toEqual(["c", "b", "d", ""]);
    await user.paste("e");
    await expectNoAxeViolations();

    await saveAndClose(user);
    expect(textsIn("بيت", list)).toEqual(["c", "b", "d", "e"]);
  },
);

test("the first item can't move up, nor the last one down", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await fillEntry(user, { tags: ["a", "b"] });

  await press(user, "Move tag 1 up");
  await press(user, "Move tag 2 down");

  expect(itemValues("Tag")).toEqual(["a", "b"]);
});

test("the only translation can't be removed, while the last tag can", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await fillEntry(user, { translations: ["a"], tags: ["a"] });

  expect(
    screen.queryByRole("button", { name: "Remove translation 1" }),
  ).toBeNull();
  await press(user, "Remove tag 1");

  expect(itemValues("Tag")).toEqual([]);
});

test("a person on a keyboard keeps their place as a list changes", async () => {
  const user = userEvent.setup();
  await openNewEntry();

  await addItem(user, "Tag");
  expect(document.activeElement).toBe(field("Tag 1"));
  await addItem(user, "Tag");
  expect(document.activeElement).toBe(field("Tag 2"));

  // It does nothing once the item is first, and focus stays all the same.
  const moveUp = screen.getByRole("button", { name: "Move tag 2 up" });
  moveUp.focus();
  await user.keyboard("{Enter}");
  expect(document.activeElement).toBe(moveUp);
  expect(moveUp.getAttribute("aria-label")).toBe("Move tag 1 up");
  expect(moveUp.getAttribute("aria-disabled")).toBe("true");
  // Browsers take focus from a button with this attribute. jsdom doesn't.
  expect(moveUp.hasAttribute("disabled")).toBe(false);

  // Moving down reorders the page around the button that was pressed.
  const moveDown = screen.getByRole("button", { name: "Move tag 1 down" });
  moveDown.focus();
  await user.keyboard("{Enter}");
  expect(document.activeElement).toBe(moveDown);
  expect(moveDown.getAttribute("aria-label")).toBe("Move tag 2 down");
  expect(moveDown.getAttribute("aria-disabled")).toBe("true");
  expect(moveDown.hasAttribute("disabled")).toBe(false);

  screen.getByRole("button", { name: "Remove tag 1" }).focus();
  await user.keyboard("{Enter}");
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Add tag" }),
  );
});

test.each(lists)(
  "an entry takes up to 10 $list, blank ones and all",
  async ({ item, list, key }) => {
    const user = userEvent.setup();
    const ten = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    await openNewEntry();

    await fillEntry(user, {
      term: "بيت",
      translations: ["house"],
      [key]: ten,
    });

    const add = `Add ${item.toLowerCase()}`;
    expect(screen.queryByRole("button", { name: add })).toBeNull();
    expect(
      screen.getByText(`An entry can have up to 10 ${list.toLowerCase()}.`),
    ).toBeTruthy();

    await press(user, `Remove ${item.toLowerCase()} 10`);
    expect(screen.getByRole("button", { name: add })).toBeTruthy();
    await addItem(user, item);
    await user.paste("k");
    await saveAndClose(user);
    expect(textsIn("بيت", list)).toEqual([...ten.slice(0, 9), "k"]);
  },
);

const longest = {
  term: "a".repeat(200),
  translations: ["b".repeat(200)],
  exampleSentences: ["c".repeat(500)],
  note: "d".repeat(2000),
  tags: ["e".repeat(40)],
};

test("every field can be as long as its limit, not counting the spaces around it", async () => {
  const user = userEvent.setup();
  await openNewEntry();

  await fillEntry(user, {
    term: ` ${longest.term} `,
    translations: longest.translations.map((text) => ` ${text} `),
    exampleSentences: longest.exampleSentences.map((text) => ` ${text} `),
    note: ` ${longest.note} `,
    tags: longest.tags.map((text) => ` ${text} `),
  });
  await saveAndClose(user);

  const { term } = longest;
  expect(textsIn(term, "Translations")).toEqual(longest.translations);
  expect(textsIn(term, "Example sentences")).toEqual(longest.exampleSentences);
  expect(textsIn(term, "Note")).toEqual([longest.note]);
  expect(textsIn(term, "Tags")).toEqual(longest.tags);
});

test("each field that is too long says so, naming itself", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await fillEntry(user, {
    term: `${longest.term}a`,
    translations: ["", "house", `${longest.translations}b`],
    exampleSentences: [`${longest.exampleSentences}c`],
    note: `${longest.note}d`,
    tags: ["home", `${longest.tags}e`],
  });

  await save(user);

  await screen.findAllByRole("alert");
  expect(errorAt("Term")).toBe(
    "The term is too long. Use 200 characters or fewer.",
  );
  expect(errorAt("Translation 1")).toBeUndefined();
  expect(errorAt("Translation 2")).toBeUndefined();
  expect(errorAt("Translation 3")).toBe(
    "The translation is too long. Use 200 characters or fewer.",
  );
  expect(errorAt("Example sentence 1")).toBe(
    "The example sentence is too long. Use 500 characters or fewer.",
  );
  expect(errorAt("Note")).toBe(
    "The note is too long. Use 2,000 characters or fewer.",
  );
  expect(errorAt("Tag 1")).toBeUndefined();
  expect(errorAt("Tag 2")).toBe(
    "The tag is too long. Use 40 characters or fewer.",
  );
  expect(document.activeElement).toBe(field("Term"));
  await expectNoAxeViolations();
});

test("a tag with a comma is refused, and saved once the comma is gone", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await fillEntry(user, {
    term: "بيت",
    translations: ["house"],
    tags: ["home", "nouns, plural"],
  });

  await save(user);

  await screen.findByRole("alert");
  expect(errorAt("Tag 1")).toBeUndefined();
  expect(errorAt("Tag 2")).toBe("A tag can't have commas.");
  expect(document.activeElement).toBe(field("Tag 2"));

  // The error is about this tag, wherever it goes.
  await press(user, "Move tag 2 up");
  expect(errorAt("Tag 1")).toBe("A tag can't have commas.");
  expect(errorAt("Tag 2")).toBeUndefined();

  await user.clear(field("Tag 1"));
  await user.type(field("Tag 1"), "nouns");
  await saveAndClose(user);
  expect(textsIn("بيت", "Tags")).toEqual(["nouns", "home"]);
});

test("a removed item takes its error with it", async () => {
  const user = userEvent.setup();
  await openNewEntry();
  await fillEntry(user, { tags: ["a, b", "home"] });
  await save(user);
  await screen.findAllByRole("alert");

  await press(user, "Remove tag 1");

  expect(itemFields("Tag")).toHaveLength(1);
  expect(errorAt("Tag 1")).toBeUndefined();
});
