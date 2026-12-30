import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  card,
  errorAt,
  field,
  fillEntry,
  itemValues,
  press,
  save,
  terms,
} from "@/test/entry-form";
import { openRoute } from "@/test/routes";

async function createGlossary(
  name: string,
  { firstLanguage = "it", destinationLanguage = "en" } = {},
) {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name,
    firstLanguage,
    destinationLanguage,
  });
  if (!created.ok) throw new Error(created.error);
  return created.id;
}

function plusButton() {
  return screen.findByRole("button", { name: "Add" });
}

/** Opens one of the sheets that home's + button offers. */
async function choose(user: UserEvent, name: "New entry" | "New glossary") {
  await user.click(await plusButton());
  await user.click(await screen.findByRole("menuitem", { name }));
  return screen.findByRole("dialog", { name });
}

/** The sheet has gone, and focus is back on the + button. */
async function expectClosedSheet() {
  const plus = await plusButton();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(plus));
}

function glossaryPicker() {
  return screen.getByLabelText<HTMLSelectElement>("Glossary");
}

function chosenGlossary() {
  return glossaryPicker().selectedOptions[0]?.text;
}

const url = () => location.pathname + location.search;

const mela = { term: "mela", translations: ["apple"] };

test("+ on home offers New entry and New glossary", async () => {
  const user = userEvent.setup();
  await createGlossary("Verbs");
  await openRoute("/");

  await user.click(await plusButton());

  const items = await screen.findAllByRole("menuitem");
  expect(items.map(({ textContent }) => textContent)).toEqual([
    "New entry",
    "New glossary",
  ]);
  await expectNoAxeViolations();
});

test.each([
  { name: "New entry", sheet: "new-entry" },
  { name: "New glossary", sheet: "new-glossary" },
] as const)(
  "$name opens over home, and Escape closes it",
  async ({ name, sheet }) => {
    const user = userEvent.setup();
    await createGlossary("Verbs");
    await openRoute("/");

    const dialog = await choose(user, name);

    expect(url()).toBe(`/?sheet=${sheet}`);
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );
    await expectNoAxeViolations();
    await user.keyboard("{Escape}");
    await expectClosedSheet();
    expect(url()).toBe("/");
  },
);

test("an entry added from home goes into the chosen glossary", async () => {
  const user = userEvent.setup();
  await createGlossary("Nouns");
  const verbs = await createGlossary("Verbs");
  const page = await openRoute("/");
  await choose(user, "New entry");
  expect(chosenGlossary()).toBe("Choose a glossary");
  expect(
    within(glossaryPicker())
      .getAllByRole("option")
      .map(({ textContent }) => textContent),
  ).toEqual(["Choose a glossary", "Nouns", "Verbs"]);

  await fillEntry(user, { term: "andare", translations: ["to go"] });
  await save(user);
  await screen.findByRole("alert");
  const describedBy = glossaryPicker().getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(describedBy)?.textContent).toBe(
    "Choose a glossary.",
  );
  expect(glossaryPicker().getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(glossaryPicker());

  await user.selectOptions(glossaryPicker(), "Verbs");
  await save(user);

  await expectClosedSheet();
  expect(url()).toBe("/");
  expect(
    screen.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual([
    "NounsItalian → English · 0 entriesTrain",
    "VerbsItalian → English · 1 entryTrain",
  ]);
  page.unmount();
  await openRoute(`/glossary?id=${verbs}`);
  await waitFor(() => expect(terms()).toEqual(["andare"]));
});

test("the fields are in the languages of the chosen glossary", async () => {
  const user = userEvent.setup();
  await createGlossary("Arabic", { firstLanguage: "ar" });
  await createGlossary("Verbs", { destinationLanguage: "he" });
  await openRoute("/");
  await choose(user, "New entry");
  expect(field("Term").lang).toBe("");
  await fillEntry(user, mela);

  await user.selectOptions(glossaryPicker(), "Arabic");
  expect(field("Term")).toMatchObject({ lang: "ar", dir: "rtl" });
  expect(field("Translation 1")).toMatchObject({ lang: "en", dir: "ltr" });

  await user.selectOptions(glossaryPicker(), "Verbs");
  expect(field("Term")).toMatchObject({ lang: "it", dir: "ltr" });
  expect(field("Translation 1")).toMatchObject({ lang: "he", dir: "rtl" });
  // What was typed is still there.
  expect(field("Term").value).toBe("mela");
});

test("New entry preselects the glossary the last one went to, even after a reload", async () => {
  const user = userEvent.setup();
  await createGlossary("Nouns");
  const verbs = await createGlossary("Verbs");
  let page = await openRoute("/");
  await choose(user, "New entry");
  await user.selectOptions(glossaryPicker(), "Nouns");
  await fillEntry(user, mela);
  await save(user);
  await expectClosedSheet();

  await choose(user, "New entry");
  expect(chosenGlossary()).toBe("Nouns");
  // Choosing one isn't using it.
  await user.selectOptions(glossaryPicker(), "Verbs");
  await user.keyboard("{Escape}");
  await expectClosedSheet();
  await choose(user, "New entry");
  expect(chosenGlossary()).toBe("Nouns");
  page.unmount();

  // Adding one in a glossary uses it too.
  page = await openRoute(`/glossary?id=${verbs}&sheet=new-entry`);
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, { term: "andare", translations: ["to go"] });
  await save(user);
  await waitFor(() => expect(terms()).toEqual(["andare"]));
  page.unmount();
  vi.resetModules();

  await openRoute("/?sheet=new-entry");
  await screen.findByRole("dialog", { name: "New entry" });
  expect(chosenGlossary()).toBe("Verbs");
  await fillEntry(user, { term: "stare", translations: ["to stay"] });
  await save(user);
  expect(await screen.findByText("2 entries")).toBeTruthy();
});

test("editing an entry doesn't change the glossary New entry preselects", async () => {
  const user = userEvent.setup();
  const nouns = await createGlossary("Nouns");
  await createGlossary("Verbs");
  let page = await openRoute("/");
  for (const glossary of ["Nouns", "Verbs"]) {
    await choose(user, "New entry");
    await user.selectOptions(glossaryPicker(), glossary);
    await fillEntry(user, mela);
    await save(user);
    await expectClosedSheet();
  }
  page.unmount();

  page = await openRoute(`/glossary?id=${nouns}`);
  await user.click(await screen.findByRole("button", { name: "Edit mela" }));
  await screen.findByRole("dialog", { name: "Edit entry" });
  await fillEntry(user, { term: "pera" });
  await save(user);
  await waitFor(() => expect(terms()).toEqual(["pera"]));
  page.unmount();

  await openRoute("/");
  await choose(user, "New entry");
  expect(chosenGlossary()).toBe("Verbs");
});

test("New entry preselects nothing once the glossary used last is deleted", async () => {
  const user = userEvent.setup();
  const nouns = await createGlossary("Nouns");
  await createGlossary("Verbs");
  await openRoute("/");
  await choose(user, "New entry");
  await user.selectOptions(glossaryPicker(), "Nouns");
  await fillEntry(user, mela);
  await save(user);
  await expectClosedSheet();

  const { deleteGlossary } = await import("@/lib/storage");
  await deleteGlossary(nouns);
  await waitFor(() => expect(screen.queryByText("Nouns")).toBeNull());

  await choose(user, "New entry");
  expect(chosenGlossary()).toBe("Choose a glossary");
});

test("a term that exists in the chosen glossary is refused, with a link to edit it there", async () => {
  const user = userEvent.setup();
  await createGlossary("Nouns");
  const verbs = await createGlossary("Verbs");
  await openRoute("/");
  await choose(user, "New entry");
  await user.selectOptions(glossaryPicker(), "Verbs");
  await fillEntry(user, mela);
  await save(user);
  await expectClosedSheet();
  await choose(user, "New entry");
  await fillEntry(user, { term: "Mela", translations: ["fruit"] });

  await save(user);
  await screen.findByRole("alert");
  expect(errorAt("Term")).toContain("This term is already in the glossary.");
  // The link is about the glossary the save was refused for.
  await user.selectOptions(glossaryPicker(), "Nouns");
  await user.click(
    screen.getByRole("link", { name: "Edit the existing entry" }),
  );

  await screen.findByRole("dialog", { name: "Edit entry" });
  expect(field("Term").value).toBe("mela");
  expect(itemValues("Translation")).toEqual(["apple"]);
  await press(user, "Close");
  await waitFor(() => expect(card("mela")).toBeTruthy());
  expect(url()).toBe(`/glossary?id=${verbs}`);
  // The link took the sheet's history entry.
  history.back();
  await plusButton();
  expect(url()).toBe("/");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("tapping Save again while it saves adds one entry", async () => {
  const user = userEvent.setup();
  await createGlossary("Verbs");
  await openRoute("/");
  await choose(user, "New entry");
  await user.selectOptions(glossaryPicker(), "Verbs");
  await fillEntry(user, mela);
  // Held back, so that what a second save would say has time to show.
  const back = vi.spyOn(history, "back").mockImplementation(() => {});

  const saveButton = screen.getByRole("button", { name: "Save" });
  fireEvent.click(saveButton);
  fireEvent.click(saveButton);
  await waitFor(() => expect(back).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 100));

  // A second save would find the term taken, by the first one.
  expect(screen.queryByRole("alert")).toBeNull();
  back.mockRestore();
  history.back();
  await expectClosedSheet();
  expect(screen.getByText("1 entry")).toBeTruthy();
});

test("without glossaries a link to New entry shows the welcome, and + goes to New glossary", async () => {
  const user = userEvent.setup();
  await openRoute("/?sheet=new-entry");

  await screen.findByRole("heading", { name: "Welcome to dictio" });
  expect(screen.queryByRole("dialog")).toBeNull();
  await user.click(screen.getByRole("button", { name: "New glossary" }));
  await screen.findByRole("dialog", { name: "New glossary" });
});
