import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import { openRoute } from "@/test/routes";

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
