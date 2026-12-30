import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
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
