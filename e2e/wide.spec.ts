import { expect, test, type Locator, type Page } from "@playwright/test";

import { addEntry, openNewEntry } from "./new-entry";
import { createGlossary, openNewGlossary } from "./new-glossary";

const WINDOW = { width: 1280, height: 800 };
test.use({ viewport: WINDOW });

const topBar = (page: Page) => page.getByRole("banner");
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

/** Where something is in the window. */
async function edges(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("Not on the screen");
  const { x, y, width, height } = box;
  return { left: x, right: x + width, top: y, bottom: y + height, width };
}

async function expectCentred(target: Locator) {
  await expect
    .poll(async () => {
      const { left, right } = await edges(target);
      return Math.abs((left + right) / 2 - WINDOW.width / 2);
    })
    .toBeLessThanOrEqual(1);
}

/** Creates a glossary with these entries, and stays on it. */
async function openGlossary(page: Page, terms: string[]) {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(heading(page, "Trip to Rome")).toBeVisible();
  for (const term of terms) {
    await addEntry(page, term, "in English");
    await expect(heading(page, term)).toBeVisible();
  }
}

/** Enough entries to scroll, "term a" to "term j". */
const MANY = [..."abcdefghij"].map((letter) => `term ${letter}`);

test("the wide layout starts at 768px", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 800 });
  await openGlossary(page, ["casa"]);
  const search = topBar(page).getByRole("link", {
    name: "Search every glossary",
  });
  for (const name of ["dictio", "Settings"]) {
    await expect(
      topBar(page).getByRole("link", { name, exact: true }),
    ).toBeVisible();
  }
  await expect(search).toBeVisible();
  // The gear in the top bar is the only one.
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(1);
  await expect(button(page, "New entry")).toHaveText("New entry");

  await page.setViewportSize({ width: 767, height: 800 });

  await expect(search).toBeHidden();
  await expect(topBar(page)).toBeHidden();
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(1);
  // The floating +, which has only an icon.
  await expect(button(page, "New entry")).toHaveText("");
  await expect(button(page, "New entry")).toHaveCSS("position", "fixed");
});

test("home has its cards in two columns, and a glossary its entries in one", async ({
  page,
}) => {
  await openGlossary(page, ["casa", "mela"]);
  const [casa, mela] = [
    await edges(page.getByRole("listitem").nth(0)),
    await edges(page.getByRole("listitem").nth(1)),
  ];
  expect(casa.width).toBe(42 * 16);
  expect(mela.left).toBe(casa.left);
  expect(mela.top).toBeGreaterThan(casa.bottom);
  await expectCentred(page.getByRole("listitem").first());

  await topBar(page).getByRole("link", { name: "dictio" }).click();
  await createGlossary(page, "Verbs");
  await expect(heading(page, "Verbs")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("listitem")).toHaveCount(2);

  const [first, second] = [
    await edges(page.getByRole("listitem").nth(0)),
    await edges(page.getByRole("listitem").nth(1)),
  ];
  expect(second.top).toBe(first.top);
  expect(second.left).toBeGreaterThan(first.right);
  const main = page.getByRole("main");
  expect((await edges(main)).width).toBe(56 * 16);
  await expectCentred(main);
});

test("a form is a dialog in the middle, which Escape and a click outside close", async ({
  page,
}) => {
  await page.goto("/");
  const dialog = await openNewGlossary(page);

  await expect.poll(async () => (await edges(dialog)).width).toBe(32 * 16);
  await expectCentred(dialog);
  await expect
    .poll(async () => {
      const { top, bottom } = await edges(dialog);
      return Math.abs((top + bottom) / 2 - WINDOW.height / 2);
    })
    .toBeLessThanOrEqual(1);
  await expect(page).toHaveURL("/?sheet=new-glossary");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/");
  await expect(button(page, "New glossary")).toBeFocused();

  await openNewGlossary(page);
  await expect(dialog).toBeVisible();
  await page.mouse.click(20, 400);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL("/");
  await expect(button(page, "New glossary")).toBeFocused();
});

/**
 * Double clicks a button that opens a form, the second click landing outside the
 * form, and then clicks outside it once more.
 */
async function doubleClickToOpen(page: Page, name: string, title = name) {
  const { left, right, top, bottom } = await edges(button(page, name));
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  await page.mouse.click(x, y);
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await edges(dialog)).top).toBeGreaterThan(y);

  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });

  // Long enough for the form to close, if it were going to.
  await page.waitForTimeout(300);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.mouse.click(20, y);
  await expect(dialog).toBeHidden();
}

test("a double click that opens a form doesn't close it again", async ({
  page,
}) => {
  // Tall enough for every button to be above the form it opens.
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.goto("/");
  await doubleClickToOpen(page, "New glossary");

  await createGlossary(page, "Trip to Rome");
  await expect(heading(page, "Trip to Rome")).toBeVisible();
  await doubleClickToOpen(page, "New entry");
  await doubleClickToOpen(page, "Glossary settings");

  await topBar(page).getByRole("link", { name: "dictio" }).click();
  await expect(heading(page, "Your glossaries")).toBeVisible();
  await doubleClickToOpen(page, "New entry");
  await doubleClickToOpen(page, "New glossary");
});

test("a form taller than the window scrolls inside its dialog", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openGlossary(page, []);
  const dialog = await openNewEntry(page);
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Save" }).scrollIntoViewIfNeeded();

  await expect(dialog.getByRole("button", { name: "Save" })).toBeInViewport({
    ratio: 1,
  });
  await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport({
    ratio: 1,
  });
});

test("Undo is a centred toast near the bottom, clear of the last card", async ({
  page,
}) => {
  await openGlossary(page, MANY);
  await button(page, "Delete term a").click();
  const toast = page.getByRole("region", { name: "Deleted entry" });

  for (const position of [0, 200, 10_000]) {
    await page.evaluate((top) => window.scrollTo(0, top), position);
    const { bottom, width } = await edges(toast);
    expect(WINDOW.height - bottom).toBe(24);
    expect(width).toBeLessThan(32 * 16);
    await expectCentred(toast);
  }
  const lastCard = await edges(page.getByRole("listitem").last());
  expect(lastCard.bottom).toBeLessThan((await edges(toast)).top);
});

test("training is centred, without the top bar", async ({ page }) => {
  await openGlossary(page, ["casa"]);
  await page.getByRole("link", { name: "Train Trip to Rome" }).click();
  await expect(button(page, "Show translations")).toBeVisible();

  await expect(topBar(page)).toBeHidden();
  const main = page.getByRole("main");
  expect((await edges(main)).width).toBe(36 * 16);
  await expectCentred(main);
});

test("the top bar stays in reach, and covers nothing it leads to", async ({
  page,
}) => {
  await openGlossary(page, MANY);
  await page.evaluate(() => window.scrollTo(0, 10_000));
  expect(await scrollTop(page)).toBeGreaterThan(200);
  await expect(topBar(page)).toBeInViewport({ ratio: 1 });

  // Focus going up the cards isn't behind it.
  await button(page, "Edit term j").focus();
  for (let press = 0; press < 18; press++) {
    await page.keyboard.press("Shift+Tab");
    const { top } = await edges(page.locator(":focus"));
    expect(top).toBeGreaterThanOrEqual((await edges(topBar(page))).bottom);
  }

  await page.evaluate(() => window.scrollTo(0, 10_000));
  await topBar(page).getByRole("link", { name: "Settings" }).click();
  await expect(heading(page, "Settings")).toBeInViewport();
  expect(await scrollTop(page)).toBe(0);

  await page
    .getByRole("alert")
    .getByRole("link", { name: "About your data" })
    .click();
  const about = heading(page, "About your data");
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
  expect((await edges(about)).top).toBeGreaterThan(
    (await edges(topBar(page))).bottom,
  );
});

test("/ opens search with its field focused and empty", async ({ page }) => {
  await openGlossary(page, ["casa"]);

  await page.keyboard.press("/");

  const field = page.getByRole("searchbox", { name: "Search every glossary" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(page).toHaveURL("/search");
  await page.keyboard.type("n/a");
  await expect(field).toHaveValue("n/a");

  await page.goBack();
  await expect(heading(page, "Trip to Rome")).toBeVisible();
});

// There the link leads to the URL that is already open.
test("the top bar's search link starts a new search on the search screen", async ({
  page,
}) => {
  await openGlossary(page, ["casa"]);
  await page.getByRole("link", { name: "Search this glossary" }).click();
  const field = page.getByRole("searchbox");
  const glossary = page.getByRole("combobox", { name: "Glossary" });
  await expect(glossary).toHaveValue("Trip to Rome");
  await field.fill("casa");

  await topBar(page)
    .getByRole("link", { name: "Search every glossary" })
    .click();

  await expect(field).toHaveAccessibleName("Search every glossary");
  await expect(field).toHaveValue("");
  await expect(field).toBeFocused();
  await expect(glossary).toHaveValue("");
});

// Next.js keeps the screens that a person has left, hidden.
test("n opens New entry where the person has scrolled to, also after other screens", async ({
  page,
}) => {
  await openGlossary(page, MANY);
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.goBack();
  await expect(heading(page, "Trip to Rome")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 300));

  await page.keyboard.press("n");

  const dialog = page.getByRole("dialog", { name: "New entry" });
  const term = dialog.getByLabel("Term", { exact: true });
  await expect(term).toBeFocused();
  await expect(term).toHaveValue("");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // Long enough for a late scroll, if there were one.
  await page.waitForTimeout(300);
  expect(await scrollTop(page)).toBe(300);
});
