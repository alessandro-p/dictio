import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export type EntryValues = {
  term?: string;
  translations?: string[];
  exampleSentences?: string[];
  note?: string;
  tags?: string[];
};

type Field = HTMLInputElement | HTMLTextAreaElement;

/** The open form's field with this label, such as "Term" or "Tag 2". */
export function field(label: string) {
  return screen.getByLabelText<Field>(label, { selector: "input, textarea" });
}

/** The items of one of the open form's lists, in order: "Tag 1", "Tag 2"… */
export function itemFields(item: string) {
  return screen.queryAllByLabelText<Field>(new RegExp(`^${item} \\d+$`));
}

export function itemValues(item: string) {
  return itemFields(item).map(({ value }) => value);
}

/** The error a screen reader reads out with the field, if it's marked invalid. */
export function errorAt(label: string) {
  if (field(label).getAttribute("aria-invalid") !== "true") return undefined;
  const id = field(label).getAttribute("aria-describedby");
  return id && document.getElementById(id)?.textContent;
}

/** Fills the open form, by pasting so that long text doesn't take long. */
export async function fillEntry(user: UserEvent, values: EntryValues) {
  if (values.term !== undefined) await fill(user, "Term", values.term);
  await fillItems(user, "Translation", values.translations);
  await fillItems(user, "Example sentence", values.exampleSentences);
  if (values.note !== undefined) await fill(user, "Note", values.note);
  await fillItems(user, "Tag", values.tags);
}

async function fillItems(user: UserEvent, item: string, texts: string[] = []) {
  for (const [index, text] of texts.entries()) {
    if (index === itemFields(item).length) await addItem(user, item);
    await fill(user, `${item} ${index + 1}`, text);
  }
}

async function fill(user: UserEvent, label: string, text: string) {
  await user.clear(field(label));
  await user.click(field(label));
  await user.paste(text);
}

export function addItem(user: UserEvent, item: string) {
  return press(user, `Add ${item.toLowerCase()}`);
}

export function save(user: UserEvent) {
  return press(user, "Save");
}

export function press(user: UserEvent, name: string) {
  return user.click(screen.getByRole("button", { name }));
}

/** The terms of the cards on screen, in order. None while a sheet is open. */
export function terms() {
  return screen
    .queryAllByRole("listitem")
    .map((card) => within(card).getByRole("heading").textContent);
}

/** The card of the entry with this term. */
export function card(term: string) {
  const found = screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByRole("heading", { name: term }));
  if (!found) throw new Error(`No card for ${term}`);
  return within(found);
}
