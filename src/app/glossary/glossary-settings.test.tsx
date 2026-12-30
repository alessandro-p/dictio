import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import { openRoute } from "@/test/routes";
import { seedDatabase } from "@/test/seed-database";

async function createGlossary(name: string) {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  return created.id;
}

function settingsButton() {
  return screen.findByRole("button", { name: "Glossary settings" });
}

/** Opens glossary settings from the glossary screen's ⋯ button. */
async function openSettings(user: UserEvent) {
  await user.click(await settingsButton());
  return screen.findByRole("dialog", { name: "Glossary settings" });
}

/** The sheet has gone, and focus is back on the ⋯ button. */
async function expectClosedSheet() {
  const settings = await settingsButton();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(settings));
}

test("⋯ opens the glossary's settings over it, with its name and its fixed languages", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await settingsButton();
  await expectNoAxeViolations();

  const sheet = await openSettings(user);

  expect(location.pathname + location.search).toBe(
    `/glossary?id=${id}&sheet=glossary-settings`,
  );
  expect(within(sheet).getByLabelText<HTMLInputElement>("Name").value).toBe(
    "Trip to Rome",
  );
  expect(within(sheet).getByText("Italian → English")).toBeTruthy();
  expect(
    within(sheet).getByText(
      "A glossary's languages can't be changed once it's created.",
    ),
  ).toBeTruthy();
  await waitFor(() =>
    expect(sheet.contains(document.activeElement)).toBe(true),
  );
  await expectNoAxeViolations();
});

test.each([
  { way: "Back", close: () => Promise.resolve(history.back()) },
  { way: "Escape", close: () => userEvent.keyboard("{Escape}") },
])("$way closes the settings, back to the glossary", async ({ close }) => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await openSettings(user);

  await close();

  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);
});

test("a link to a glossary's settings opens them", async () => {
  const id = await createGlossary("Trip to Rome");

  await openRoute(`/glossary?id=${id}&sheet=glossary-settings`);

  await screen.findByRole("dialog", { name: "Glossary settings" });
  await userEvent.keyboard("{Escape}");
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);
});

function nameField() {
  return screen.getByLabelText<HTMLInputElement>("Name");
}

async function rename(user: UserEvent, name: string) {
  await user.clear(nameField());
  if (name) await user.type(nameField(), name);
  await user.click(screen.getByRole("button", { name: "Save" }));
}

test("a new name shows on the glossary and on home", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  const page = await openRoute(`/glossary?id=${id}`);
  await openSettings(user);

  await rename(user, "  Trip to Milan ");

  expect(
    await screen.findByRole("heading", { level: 1, name: "Trip to Milan" }),
  ).toBeTruthy();
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(`/glossary?id=${id}`);

  page.unmount();
  await openRoute("/");
  expect(
    await screen.findByRole("link", { name: "Trip to Milan" }),
  ).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Trip to Rome" })).toBeNull();
});

test.each([
  { problem: "an empty", name: "   ", message: "Enter a name." },
  {
    problem: "a too long",
    name: "a".repeat(81),
    message: "Use 80 characters or fewer.",
  },
  {
    problem: "another glossary's",
    name: " VERBS  ",
    message: "You already have a glossary with this name.",
  },
])(
  "$problem name is refused and changes nothing",
  async ({ name, message }) => {
    const user = userEvent.setup();
    await createGlossary("Verbs");
    const id = await createGlossary("Trip to Rome");
    await openRoute(`/glossary?id=${id}`);
    await openSettings(user);

    await rename(user, name);

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(nameField().getAttribute("aria-invalid")).toBe("true");
    expect(nameField().getAttribute("aria-describedby")).toBe(
      screen.getByRole("alert").id,
    );
    await expectNoAxeViolations();
    await user.keyboard("{Escape}");
    await expectClosedSheet();
    expect(screen.getByRole("heading", { name: "Trip to Rome" })).toBeTruthy();
  },
);

test("a glossary's own name can change case", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await openSettings(user);

  await rename(user, "TRIP TO ROME");

  expect(
    await screen.findByRole("heading", { level: 1, name: "TRIP TO ROME" }),
  ).toBeTruthy();
});

test("a glossary's old name is free once it's renamed", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await openSettings(user);
  await rename(user, "Trip to Milan");
  await screen.findByRole("heading", { level: 1, name: "Trip to Milan" });

  await expect(createGlossary("Trip to Rome")).resolves.toBeTruthy();
  await expect(createGlossary("trip to milan")).rejects.toThrow(
    "duplicate-name",
  );
});

test("a failed rename keeps what was typed, and trying again saves it", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await openSettings(user);
  const put = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(() => {
      throw new DOMException("The disk is full", "QuotaExceededError");
    });

  await rename(user, "Trip to Milan");

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't save. Your changes are still here. Try again.",
  );
  expect(nameField().value).toBe("Trip to Milan");
  await expectNoAxeViolations();

  put.mockRestore();
  await user.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("heading", { level: 1, name: "Trip to Milan" });
  await expectClosedSheet();
});

test("a rename that finishes after its sheet was closed leaves the next one open", async () => {
  const user = userEvent.setup();
  const id = await createGlossary("Trip to Rome");
  await openRoute(`/glossary?id=${id}`);
  await openSettings(user);
  const finishOtherWrite = await keepDatabaseBusy();

  await rename(user, "Trip to Milan");
  await user.keyboard("{Escape}");
  await expectClosedSheet();
  await openSettings(user);
  finishOtherWrite();

  // Hidden behind the sheet, the glossary has its new name once it is saved.
  await screen.findByRole("heading", { name: "Trip to Milan", hidden: true });
  // Long enough for the sheet to close, if it were going to.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(
    screen.getByRole("dialog", { name: "Glossary settings" }),
  ).toBeTruthy();
});

const ROME = "8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11";
const VERBS = "3f0d8a52-0a6b-4f0e-8a3c-5b8d7e6f9c21";

/** "Trip to Rome" with this many entries, and "Verbs" with one. */
async function seedGlossaries(romeEntries: number) {
  await seedDatabase(10, (database) => {
    const glossaries = database.createObjectStore("glossaries", {
      keyPath: "id",
    });
    glossaries.createIndex("nameKey", "nameKey", { unique: true });
    const entries = database.createObjectStore("entries", { keyPath: "id" });
    entries.createIndex("glossaryId", "glossaryId");

    const languages = { firstLanguage: "it", destinationLanguage: "en" };
    glossaries.add({
      ...languages,
      id: ROME,
      name: "Trip to Rome",
      nameKey: "trip to rome",
      tint: "coral",
    });
    glossaries.add({
      ...languages,
      id: VERBS,
      name: "Verbs",
      nameKey: "verbs",
      tint: "green",
    });
    for (let entry = 0; entry < romeEntries; entry++) {
      entries.add({
        id: `rome-${entry}`,
        glossaryId: ROME,
        term: `term ${entry}`,
        translations: ["translation"],
      });
    }
    entries.add({
      id: "verbs-0",
      glossaryId: VERBS,
      term: "andare",
      translations: ["to go"],
    });
  });
}

/** Asks to delete the glossary whose settings are open. */
async function askToDelete(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Delete glossary" }));
  return screen.findByRole("alertdialog", { name: "Delete “Trip to Rome”?" });
}

function confirmDelete(user: UserEvent) {
  return user.click(screen.getByRole("button", { name: "Delete" }));
}

test.each([
  {
    count: 0,
    message: "It has no entries. You can't undo this.",
  },
  {
    count: 1,
    message: "Its 1 entry will be deleted with it. You can't undo this.",
  },
  {
    count: 2,
    message: "Its 2 entries will be deleted with it. You can't undo this.",
  },
])(
  "deleting a glossary asks first, saying how many entries go with it: $count",
  async ({ count, message }) => {
    const user = userEvent.setup();
    await seedGlossaries(count);
    await openRoute(`/glossary?id=${ROME}`);
    await openSettings(user);

    const confirmation = await askToDelete(user);

    expect(within(confirmation).getByText(message)).toBeTruthy();
    // A stray Enter must not delete anything.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(confirmation).getByRole("button", { name: "Cancel" }),
      ),
    );
    await expectNoAxeViolations();
  },
);

test.each([
  {
    way: "Cancel",
    cancel: () =>
      userEvent.click(screen.getByRole("button", { name: "Cancel" })),
  },
  { way: "Escape", cancel: () => userEvent.keyboard("{Escape}") },
])(
  "$way in the confirmation goes back to the settings, deleting nothing",
  async ({ cancel }) => {
    const user = userEvent.setup();
    await seedGlossaries(2);
    await openRoute(`/glossary?id=${ROME}`);
    await openSettings(user);
    await askToDelete(user);

    await cancel();

    await screen.findByRole("dialog", { name: "Glossary settings" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Delete glossary" }),
      ),
    );
    await user.keyboard("{Escape}");
    await expectClosedSheet();
    expect(screen.getByRole("heading", { name: "Trip to Rome" })).toBeTruthy();
    expect(screen.getByText("2 entries")).toBeTruthy();
  },
);

test("Back closes the confirmation with the settings, deleting nothing", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  await askToDelete(user);

  history.back();

  await expectClosedSheet();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.getByText("2 entries")).toBeTruthy();
});

test("confirming deletes the glossary with its entries, and goes home", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  await askToDelete(user);

  await confirmDelete(user);

  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(location.pathname + location.search).toBe("/");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  // The other glossary keeps its entry.
  const cards = screen.getAllByRole("listitem");
  expect(cards.map((card) => card.textContent)).toEqual([
    "VerbsItalian → English · 1 entry",
  ]);

  // Entries left behind would turn up in a glossary with the same id.
  vi.spyOn(crypto, "randomUUID").mockReturnValue(ROME);
  await createGlossary("Trip to Milan");
  expect(await screen.findByText("0 entries")).toBeTruthy();
});

test("a delete that fails halfway keeps the glossary and every entry, and can be tried again", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  const failing = failOnSecondStore();
  await askToDelete(user);

  await confirmDelete(user);

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't delete. Nothing has changed. Try again.",
  );
  await expectNoAxeViolations();
  expect(
    screen.getByText(
      "Its 2 entries will be deleted with it. You can't undo this.",
    ),
  ).toBeTruthy();

  failing.mockRestore();
  await confirmDelete(user);
  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(screen.queryByRole("link", { name: "Trip to Rome" })).toBeNull();
});

/** Has storage fail once a delete has emptied one store and starts on another. */
function failOnSecondStore() {
  const realDelete = IDBObjectStore.prototype.delete;
  const stores = new Set<string>();
  return vi
    .spyOn(IDBObjectStore.prototype, "delete")
    .mockImplementation(function (this: IDBObjectStore, key) {
      stores.add(this.name);
      if (stores.size > 1) {
        throw new DOMException("The write failed", "UnknownError");
      }
      return realDelete.call(this, key);
    });
}

test("once confirmed, a delete under way can't be cancelled", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  await askToDelete(user);
  const finishOtherWrite = await keepDatabaseBusy();

  await confirmDelete(user);
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled,
  ).toBe(true);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("alertdialog")).toBeTruthy();

  finishOtherWrite();
  await screen.findByRole("heading", { name: "Your glossaries" });
});

test("a delete that finishes after its sheet was closed still goes home", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  await askToDelete(user);
  const finishOtherWrite = await keepDatabaseBusy();
  await confirmDelete(user);

  history.back();
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  finishOtherWrite();

  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(location.pathname + location.search).toBe("/");
});

test("a delete that finishes once the person is in another glossary leaves them there", async () => {
  const user = userEvent.setup();
  await seedGlossaries(2);
  await openRoute(`/glossary?id=${ROME}`);
  await openSettings(user);
  await askToDelete(user);
  const finishOtherWrite = await keepDatabaseBusy();
  await confirmDelete(user);

  act(() => history.pushState(null, "", `/glossary?id=${VERBS}`));
  finishOtherWrite();
  await screen.findByRole("heading", { name: "Verbs" });
  // The name is free again, so the glossary is gone.
  await createGlossary("Trip to Rome");

  expect(screen.getByRole("heading", { name: "Verbs" })).toBeTruthy();
  expect(location.pathname + location.search).toBe(`/glossary?id=${VERBS}`);
});
