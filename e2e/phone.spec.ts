import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";

import { addEntry, openNewEntry, openNewEntryFromHome } from "./new-entry";
import { createGlossary, openNewGlossary, saveGlossary } from "./new-glossary";

test.use(devices["Pixel 7"]);

/**
 * Every button, field and link in part of the page that is under 44×44px, but
 * for the hidden fields where Base UI keeps a combobox's value.
 */
async function smallTargets(
  page: Page,
  within: "main" | "menu" | "dialog" | "alertdialog" | "region" | "listbox",
) {
  const targets = page
    .getByRole(within)
    .locator(
      "button, input:not([aria-hidden=true]), select, textarea, a, [role=menuitem], [role=option]",
    )
    .filter({ visible: true });
  await expect(targets).not.toHaveCount(0);
  return targets.evaluateAll((elements) =>
    elements
      .map((element) => {
        const { width, height } = element.getBoundingClientRect();
        const name = element.ariaLabel ?? element.textContent;
        return { name: name || element.tagName, width, height };
      })
      .filter(({ width, height }) => width < 44 || height < 44),
  );
}

test("everything to tap is at least 44px", async ({ page }) => {
  await page.goto("/glossary");
  await expect(
    page.getByRole("heading", { name: "This glossary isn't here" }),
  ).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);

  await page.getByRole("link", { name: "Go to your glossaries" }).click();
  const sheet = await openNewGlossary(page);
  await expect(sheet).toBeVisible();
  expect(await smallTargets(page, "dialog")).toEqual([]);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  await createGlossary(page, "A");
  await expect(
    page.getByRole("heading", { level: 1, name: "A" }),
  ).toBeVisible();
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);

  await page.getByRole("link", { name: "Train A" }).click();
  const reveal = page.getByRole("button", { name: "Show translations" });
  await expect(reveal).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);
  await reveal.click();
  expect(await smallTargets(page, "main")).toEqual([]);
  await page.getByRole("button", { name: "I didn't" }).click();
  await expect(page.getByRole("button", { name: "Edit casa" })).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);
  await page.getByRole("link", { name: "Done" }).click();

  const newEntry = await openNewEntry(page);
  await expect(newEntry).toBeVisible();
  for (const item of ["translation", "example sentence", "tag"]) {
    await newEntry.getByRole("button", { name: `Add ${item}` }).click();
  }
  expect(await smallTargets(page, "dialog")).toEqual([]);
  await newEntry.getByLabel("Term", { exact: true }).fill("casa");
  await newEntry.getByLabel("Translation 1", { exact: true }).fill("house");
  await newEntry.getByRole("button", { name: "Save" }).click();
  await expect(newEntry.getByRole("link")).toBeVisible();
  expect(await smallTargets(page, "dialog")).toEqual([]);
  await newEntry.getByRole("button", { name: "Close" }).click();
  await expect(newEntry).toBeHidden();

  await page.getByRole("button", { name: "Glossary settings" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await smallTargets(page, "dialog")).toEqual([]);
  await page.getByRole("button", { name: "Delete glossary" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  // Its opening animation scales it up from a little smaller.
  await expect.poll(() => smallTargets(page, "alertdialog")).toEqual([]);
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await expect(
    page.getByRole("link", { name: "A", exact: true }),
  ).toBeVisible();
  // Of the export reminder.
  await expect(page.getByRole("button", { name: "Export" })).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect.poll(() => smallTargets(page, "menu")).toEqual([]);
  await page.getByRole("menuitem", { name: "New entry" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await smallTargets(page, "dialog")).toEqual([]);
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: "Search every glossary" }).click();
  await page.getByRole("searchbox").fill("casa");
  await expect(page.getByRole("button", { name: "Edit casa" })).toBeVisible();
  // Its options, and the button that clears it.
  const filter = page.getByRole("combobox", { name: "Glossary" });
  await filter.click();
  await expect.poll(() => smallTargets(page, "listbox")).toEqual([]);
  await page.getByRole("option", { name: "A" }).click();
  await expect(filter).toHaveValue("A");
  // The filtered results take the place of the ones before.
  await expect.poll(() => smallTargets(page, "main")).toEqual([]);

  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  const choices = page.getByRole("radiogroup").locator("label");
  await expect(choices).toHaveCount(3);
  for (const choice of await choices.all()) {
    expect((await choice.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole("button", { name: "Export" })).toBeVisible();
  expect(await smallTargets(page, "main")).toEqual([]);
});

/** Where something is on the screen. */
async function edges(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("Not on the screen");
  return { top: box.y, bottom: box.y + box.height };
}

test("the Undo bar, + and the last card don't cover each other", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  // Terms as long as they get, for the tallest bar.
  const terms = ["a", "b", "c", "d", "e"].map((letter) => letter.repeat(200));
  for (const term of terms) {
    await addEntry(page, term, "translation");
    await expect(page.getByRole("heading", { name: term })).toBeVisible();
  }
  const bar = page.getByRole("region", { name: "Deleted entry" });
  const plus = page.getByRole("button", { name: "New entry" });

  await page.getByRole("button", { name: /^Delete a/ }).click();
  await expect(bar.getByRole("button", { name: "Undo" })).toBeFocused();
  expect(await smallTargets(page, "region")).toEqual([]);

  // It stays put while the list scrolls behind it.
  for (const position of [0, 200, 10_000]) {
    await page.evaluate((top) => window.scrollTo(0, top), position);
    await expect(bar).toBeInViewport({ ratio: 1 });
    expect((await edges(bar)).bottom).toBeLessThan((await edges(plus)).top);
  }
  // The end of the list scrolls clear of it.
  const lastCard = page.getByRole("listitem").last();
  expect((await edges(lastCard)).bottom).toBeLessThan((await edges(bar)).top);

  // Its message about a failure makes it taller.
  await addEntry(page, "a".repeat(200), "translation");
  await expect(page.getByRole("heading", { name: /^a/ })).toBeVisible();
  await bar.getByRole("button", { name: "Undo" }).click();
  await expect(
    bar.getByText("This term is already in the glossary."),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 10_000));
  expect((await edges(bar)).bottom).toBeLessThan((await edges(plus)).top);
  expect((await edges(lastCard)).bottom).toBeLessThan((await edges(bar)).top);
});

/** The fields of the open sheet, with the size of their text in pixels. */
async function textSizes(page: Page) {
  const fields = page
    .getByRole("dialog")
    .locator("input, select, textarea")
    .filter({ visible: true });
  return fields.evaluateAll((elements) =>
    elements.map((element) => ({
      field: (element as HTMLInputElement).labels?.[0]?.textContent,
      size: parseFloat(getComputedStyle(element).fontSize),
    })),
  );
}

// iOS Safari zooms the page in when a field with smaller text gets focus.
test("every field has text of at least 16px", async ({ page }) => {
  await page.goto("/");
  await expect(await openNewGlossary(page)).toBeVisible();
  const newGlossary = await textSizes(page);
  expect(newGlossary).toHaveLength(3);
  expect(newGlossary.filter(({ size }) => size < 16)).toEqual([]);
  await page.keyboard.press("Escape");

  await createGlossary(page, "Trip to Rome");
  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  const sheet = await openNewEntryFromHome(page);
  for (const item of ["example sentence", "tag"]) {
    await sheet.getByRole("button", { name: `Add ${item}` }).click();
  }
  const newEntry = await textSizes(page);
  expect(newEntry.map(({ field }) => field)).toEqual([
    "Glossary",
    "Term",
    "Translation 1",
    "Example sentence 1",
    "Note",
    "Tag 1",
  ]);
  expect(newEntry.filter(({ size }) => size < 16)).toEqual([]);

  await page.goto("/search");
  await expect(page.getByRole("searchbox")).toHaveCSS("font-size", "16px");
  for (const name of ["Glossary", "Tag"]) {
    await expect(page.getByRole("combobox", { name })).toHaveCSS(
      "font-size",
      "16px",
    );
  }
});

test("a refused save brings its message into view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
  const sheet = await openNewEntry(page);
  for (const item of ["example sentence", "tag"]) {
    await sheet.getByRole("button", { name: `Add ${item}` }).click();
  }
  const term = sheet.getByLabel("Term", { exact: true });
  const save = sheet.getByRole("button", { name: "Save" });
  await term.fill("casa");
  await sheet.getByLabel("Translation 1", { exact: true }).fill("house");
  await sheet
    .getByLabel("Example sentence 1", { exact: true })
    .fill("La casa è grande.");
  await sheet.getByLabel("Tag 1", { exact: true }).fill("home");

  await save.click();

  await expect(term).toBeFocused();
  await expect(
    sheet.getByText("This term is already in the glossary."),
  ).toBeInViewport({ ratio: 1 });

  // A message that belongs to no field is at the other end of the form.
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException("The disk is full", "QuotaExceededError");
    };
  });
  await sheet.getByLabel("Note").fill("A line\n".repeat(20));
  await term.fill("mela");
  await expect(save).not.toBeInViewport();

  await term.press("Enter");

  await expect(sheet.getByText("Couldn't save.")).toBeInViewport({ ratio: 1 });
});

test("the sheet sits on the bottom edge, across the screen", async ({
  page,
}) => {
  await page.goto("/");
  const sheet = await openNewGlossary(page);

  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await expect
    .poll(async () => {
      const box = await sheet.boundingBox();
      return (
        box && {
          left: box.x,
          right: box.x + box.width,
          bottom: box.y + box.height,
        }
      );
    })
    .toEqual({ left: 0, right: width, bottom: height });
});

/** Taps a button twice, 150ms apart, without looking in between. */
async function doubleTap(page: Page, button: Locator) {
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  if (!box) throw new Error("Nothing to tap");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(150);
  await page.touchscreen.tap(x, y);
  return { x, y };
}

/** Home with its export reminder over enough glossaries to move up into. */
async function openHomeWithReminder(page: Page) {
  await page.goto("/");
  for (const name of ["A", "B", "C"]) {
    if (name === "A") {
      await createGlossary(page, name);
    } else {
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await page.getByRole("menuitem", { name: "New glossary" }).click();
      await saveGlossary(page.getByRole("dialog"), name);
    }
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    if (name === "A") {
      await addEntry(page, "casa", "house");
      await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
    }
    await page.getByRole("link", { name: "Back to your glossaries" }).click();
  }
  return page.getByRole("region", { name: "Back up your data" });
}

for (const { name, files } of [
  { name: "Export", files: 1 },
  { name: "Dismiss for 30 days", files: 0 },
]) {
  test(`a double tap on the reminder's ${name} acts once and opens nothing`, async ({
    page,
  }) => {
    const reminder = await openHomeWithReminder(page);
    const downloads: string[] = [];
    page.on("download", (download) =>
      downloads.push(download.suggestedFilename()),
    );

    const tapped = await doubleTap(
      page,
      reminder.getByRole("button", { name }),
    );

    await expect(reminder).toBeHidden();
    // Long enough for a second act, or for a glossary to open.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL("/");
    expect(downloads).toHaveLength(files);
    // A link did move up under the finger.
    const link = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.pathname,
      tapped,
    );
    expect(link).toBeDefined();
    // And the next tap is heard.
    await page.getByRole("link", { name: "B", exact: true }).tap();
    await expect(
      page.getByRole("heading", { level: 1, name: "B" }),
    ).toBeVisible();
  });
}

test("a double tap on Export in Settings downloads one file", async ({
  page,
}) => {
  await page.goto("/settings");
  const downloads: string[] = [];
  page.on("download", (download) =>
    downloads.push(download.suggestedFilename()),
  );

  await doubleTap(page, page.getByRole("button", { name: "Export" }));

  await expect(page.getByText("Last export: today")).toBeVisible();
  await page.waitForTimeout(500);
  expect(downloads).toHaveLength(1);
});
