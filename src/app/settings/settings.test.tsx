import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { press } from "@/test/entry-form";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

test("the gear on home opens Settings, with its three sections and no +", async () => {
  const user = userEvent.setup();
  await openRoute("/");
  await screen.findByRole("button", { name: "New glossary" });

  await user.click(screen.getByRole("link", { name: "Settings" }));

  expect(
    await screen.findByRole("heading", { level: 1, name: "Settings" }),
  ).toBeTruthy();
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual(["Appearance", "Your data", "About your data"]);
  expect(
    screen.queryByRole("button", { name: /^(Add|New glossary|New entry)$/ }),
  ).toBeNull();
  await expectNoAxeViolations();

  await user.click(
    screen.getByRole("link", { name: "Back to your glossaries" }),
  );
  await screen.findByRole("button", { name: "New glossary" });
});

test("the gear on a glossary's screen opens Settings", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([]);
  await openRoute(`/glossary?id=${id}`);

  await user.click(await screen.findByRole("link", { name: "Settings" }));

  await screen.findByRole("heading", { level: 1, name: "Settings" });
});

test("About your data covers where data lives, privacy, installing and backups", async () => {
  await openRoute("/settings");

  const section = screen.getByRole("region", { name: "About your data" });
  const about = within(section);
  expect(
    about
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Where your data lives",
    "Nothing leaves your browser",
    "Install dictio to keep your data",
    "Export is the real backup",
  ]);
  for (const point of [
    "only in this browser, on this device",
    "no account and no sync",
    "Deleting this site's data in the browser deletes them too",
    "A link to a glossary works only here",
    "no analytics, no cookies and no trackers",
    "the recommended way to keep your data",
    "If it isn't installed, Safari deletes its data after 7 days without a visit",
    "the Home Screen app starts empty",
  ]) {
    expect(section.textContent).toContain(point);
  }
  expect(
    about.getAllByRole("listitem").map((step) => step.textContent),
  ).toEqual([
    "In Safari, tap Share, then Add to Home Screen.",
    "Still in Safari, export your data.",
    "Open dictio from the Home Screen and import the file.",
  ]);
  const yourData = screen.getByRole("region", { name: "Your data" });
  expect(
    about.getByRole("link", { name: "Go to Your data" }).getAttribute("href"),
  ).toBe(`/settings#${yourData.id}`);
});

test("closing the Undo bar in Settings leaves focus on the way back", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByRole("heading", { name: "casa" });
  await press(user, "Delete casa");
  await user.click(screen.getByRole("link", { name: "Settings" }));

  await press(user, "Dismiss");

  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "Back to your glossaries" }),
    ),
  );
});
