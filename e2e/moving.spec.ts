import { devices, expect, test, type Page } from "@playwright/test";

import { addEntry } from "./new-entry";
import { openNewGlossary, saveGlossary } from "./new-glossary";
import { chooseFile } from "./seed";

const SCREENS = {
  phone: devices["Pixel 7"].viewport,
  wide: devices["Desktop Chrome"].viewport,
};

/** By role, which leaves out the screens before, still in the page but hidden. */
const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const link = (page: Page, name: string) =>
  page.getByRole("main").getByRole("link", { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Focus is on the screen's heading, and Tab goes on from there. */
async function expectAtHeading(page: Page, name: string) {
  await expect(title(page, name)).toBeFocused();
  // Long enough for something else to take focus, if it were going to, and for
  // the hidden screen to follow the URL.
  await page.waitForTimeout(300);
  await expect(title(page, name)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("main").locator(":focus")).toBeVisible();
  await expect(title(page, name)).not.toBeFocused();
}

/** Creates a glossary from home, and stays on it. */
async function createGlossary(page: Page) {
  await page.goto("/");
  const sheet = await openNewGlossary(page);
  await saveGlossary(sheet, "Trip to Rome");
  await expect(title(page, "Trip to Rome")).toBeVisible();
}

/** From Settings, imports over every glossary, which gives each a new id. */
async function replaceEveryGlossary(page: Page) {
  await chooseFile(page, [
    {
      name: "Verbs",
      firstLanguage: "it",
      destinationLanguage: "en",
      tint: "coral",
      entries: [],
    },
  ]);
  await button(page, "Replace everything").click();
  await expect(
    page.getByText("Imported 1 glossary and 0 entries."),
  ).toBeVisible();
}

for (const [screen, viewport] of Object.entries(SCREENS)) {
  test.describe(`on a ${screen} screen`, () => {
    test.use({ viewport });

    test("focus goes to the heading of a glossary that is created or opened, and of home after it", async ({
      page,
    }) => {
      await createGlossary(page);
      await expectAtHeading(page, "Trip to Rome");

      await link(page, "Back to your glossaries").press("Enter");
      await expectAtHeading(page, "dictio");
      await link(page, "Trip to Rome").press("Enter");
      await expectAtHeading(page, "Trip to Rome");

      await button(page, "Glossary settings").press("Enter");
      await button(page, "Delete glossary").press("Enter");
      await button(page, "Delete").press("Enter");
      await expect(page.getByText("Welcome to dictio")).toBeVisible();
      await expectAtHeading(page, "dictio");
    });

    test("focus goes to a training card, and to the glossary's heading after it", async ({
      page,
    }) => {
      await createGlossary(page);
      await addEntry(page, "casa", "house");
      await link(page, "Train Trip to Rome").press("Enter");
      await expect(button(page, "Show translations")).toBeFocused();

      await page.getByRole("link", { name: "Close training" }).press("Enter");
      await expectAtHeading(page, "Trip to Rome");

      await link(page, "Train Trip to Rome").press("Enter");
      await button(page, "Show translations").press("Enter");
      await button(page, "I knew it").press("Enter");
      await expect(link(page, "Done")).toBeFocused();
      await link(page, "Done").press("Enter");
      await expectAtHeading(page, "Trip to Rome");
    });

    test("focus goes to a heading on Back and Forward", async ({ page }) => {
      await createGlossary(page);
      await page.getByRole("link", { name: "Settings" }).press("Enter");
      await expectAtHeading(page, "Settings");
      await link(page, "Back to your glossaries").press("Enter");
      await expectAtHeading(page, "dictio");
      await page
        .getByRole("link", { name: "Search every glossary" })
        .press("Enter");
      await expect(page.getByRole("searchbox")).toBeFocused();
      await page.waitForTimeout(300);

      await page.goBack();
      await expectAtHeading(page, "dictio");
      await page.goForward();
      // Its field only takes focus on opening, as that brings up a keyboard.
      await expectAtHeading(page, "Search every glossary");
      await page.goBack();
      await expectAtHeading(page, "dictio");
      await page.goBack();
      await expectAtHeading(page, "Settings");
      await page.goBack();
      await expectAtHeading(page, "Trip to Rome");
      await page.goBack();
      await expectAtHeading(page, "dictio");

      await page.goForward();
      await expectAtHeading(page, "Trip to Rome");
      await page.goForward();
      await expectAtHeading(page, "Settings");
      await page.goForward();
      await expectAtHeading(page, "dictio");
    });
  });
}

test("focus goes to the heading of another glossary, straight from the first", async ({
  page,
}) => {
  await createGlossary(page);
  await link(page, "Back to your glossaries").press("Enter");
  await saveGlossary(await openNewGlossary(page), "Verbs");
  await expectAtHeading(page, "Verbs");

  // As from the list of the browser's Back button.
  await page.evaluate(() => window.history.go(-2));

  await expectAtHeading(page, "Trip to Rome");
});

test("focus goes to the form that Forward opens on home", async ({ page }) => {
  await page.goto("/settings");
  await link(page, "Back to your glossaries").press("Enter");
  await expectAtHeading(page, "dictio");
  const form = await openNewGlossary(page);
  await expect(form).toBeVisible();
  await page.evaluate(() => window.history.go(-2));
  await expectAtHeading(page, "Settings");

  await page.evaluate(() => window.history.go(2));

  await expect(form.locator(":focus")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(form.locator(":focus")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "New glossary")).toBeFocused();
});

test("closing a form that n opened right after a move focuses the button for it", async ({
  page,
}) => {
  await createGlossary(page);
  await expect(title(page, "Trip to Rome")).toBeFocused();

  await page.keyboard.press("n");
  const form = page.getByRole("dialog", { name: "New entry" });
  await expect(form.locator(":focus")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(button(page, "New entry")).toBeFocused();
});

// The hidden screen shows the glossary it had until it has read the database.
test("focus goes to the heading that says a glossary has gone, on Back to it", async ({
  page,
}) => {
  await createGlossary(page);
  await page.getByRole("link", { name: "Settings" }).press("Enter");
  await expectAtHeading(page, "Settings");
  await replaceEveryGlossary(page);

  await page.goBack();

  await expectAtHeading(page, "This glossary isn't here");
});

test("focus goes to that heading on Back to training on a glossary that has gone", async ({
  page,
}) => {
  await createGlossary(page);
  await addEntry(page, "casa", "house");
  await link(page, "Train Trip to Rome").press("Enter");
  await expect(button(page, "Show translations")).toBeFocused();
  await page.getByRole("link", { name: "Close training" }).press("Enter");
  await expectAtHeading(page, "Trip to Rome");
  await page.getByRole("link", { name: "Settings" }).press("Enter");
  await expectAtHeading(page, "Settings");
  await replaceEveryGlossary(page);

  await page.evaluate(() => window.history.go(-2));

  await expectAtHeading(page, "This glossary isn't here");
});

test("focus goes to the section of Settings that a link leads to", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About your data" }).press("Enter");

  const section = page.getByRole("region", { name: "About your data" });
  await expect(section).toBeFocused();
  await page.waitForTimeout(300);
  await expect(section).toBeFocused();
});

test("focus goes to the heading of home after a page that doesn't exist", async ({
  page,
}) => {
  await page.goto("/no-such-page");
  await link(page, "Go to your glossaries").press("Enter");

  await expectAtHeading(page, "dictio");
});

test("loading or reloading a page leaves focus alone", async ({ page }) => {
  await createGlossary(page);

  for (const { path, name } of [
    { path: page.url(), name: "Trip to Rome" },
    { path: "/", name: "dictio" },
    { path: "/settings", name: "Settings" },
    { path: "/no-such-page", name: "This page isn't here" },
  ]) {
    await page.goto(path);
    for (const load of ["first", "again"]) {
      if (load === "again") await page.reload();
      await expect(title(page, name)).toBeVisible();
      // Long enough for focus to move, if it were going to.
      await page.waitForTimeout(300);
      await expect(page.locator("body")).toBeFocused();
    }
  }
});

test("a click or a tap leaves no outline around the heading it leads to", async ({
  page,
}) => {
  const expectNoOutline = async (name: string) => {
    await expect(title(page, name)).toBeFocused();
    await expect(title(page, name)).toHaveCSS("outline-style", "none");
    await expect(title(page, name)).toHaveCSS("box-shadow", "none");
  };
  await createGlossary(page);
  await expectNoOutline("Trip to Rome");
  await link(page, "Back to your glossaries").click();
  await expectNoOutline("dictio");
  await link(page, "Trip to Rome").click();
  await expectNoOutline("Trip to Rome");
  await page.getByRole("link", { name: "Settings" }).click();
  await expectNoOutline("Settings");
  await page.goBack();
  await expectNoOutline("Trip to Rome");
});

test("each screen has a title of its own, also when moving between them", async ({
  page,
}) => {
  await page.goto("/no-such-page");
  await expect(page).toHaveTitle("Page not found · dictio");
  await link(page, "Go to your glossaries").click();
  await expect(page).toHaveTitle("dictio");
  await saveGlossary(await openNewGlossary(page), "Trip to Rome");
  await expect(page).toHaveTitle("Glossary · dictio");
  await addEntry(page, "casa", "house");
  await link(page, "Train Trip to Rome").click();
  await expect(page).toHaveTitle("Training · dictio");
  await page.getByRole("link", { name: "Close training" }).click();
  await expect(page).toHaveTitle("Glossary · dictio");
  await link(page, "Search this glossary").click();
  await expect(page).toHaveTitle("Search · dictio");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveTitle("Settings · dictio");
  // What Next.js tells a screen reader.
  await expect(page.locator("next-route-announcer")).toHaveText(
    "Settings · dictio",
  );

  await page.goBack();
  await expect(page).toHaveTitle("Search · dictio");
});
