import { devices, expect, test, type Page } from "@playwright/test";

import { addEntry, openNewEntry } from "./new-entry";
import { createGlossary, openNewGlossary } from "./new-glossary";

test.use(devices["Pixel 7"]);

/** Every button, field and link in part of the page that is under 44×44px. */
async function smallTargets(
  page: Page,
  within: "main" | "dialog" | "alertdialog",
) {
  const targets = page
    .getByRole(within)
    .locator("button, input, select, textarea, a")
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

  const newEntry = await openNewEntry(page);
  await expect(newEntry).toBeVisible();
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
  expect(await smallTargets(page, "main")).toEqual([]);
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
