import { expect, test, type Page } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

/** Presses Import and picks a file, which only a browser can open and read. */
async function chooseFile(page: Page, path: string) {
  const choosing = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import" }).click();
  await (await choosing).setFiles(path);
}

test("an exported file can be imported, also when chosen again after a cancel", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "città", "city");
  await expect(page.getByRole("heading", { name: "città" })).toBeVisible();
  const glossaryUrl = page.url();
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  const file = await (await downloading).path();
  const otherTab = await context.newPage();
  await otherTab.goto(glossaryUrl);
  await expect(otherTab.getByRole("heading", { name: "città" })).toBeVisible();
  const confirmation = page.getByRole("alertdialog");

  await chooseFile(page, file);
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toBeHidden();
  await expect(page.getByRole("button", { name: "Import" })).toBeFocused();
  await chooseFile(page, file);
  await confirmation
    .getByRole("button", { name: "Replace everything" })
    .click();

  await expect(
    page.getByText("Imported 1 glossary and 1 entry."),
  ).toBeVisible();
  await expect(page.getByText("Last export: today")).toBeVisible();
  await expect(
    otherTab.getByRole("heading", { name: "This glossary isn't here" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await page.getByRole("link", { name: "Trip to Rome", exact: true }).click();
  await expect(page.getByRole("heading", { name: "città" })).toBeVisible();
});

test("a held Enter imports once, and doesn't open the file picker again", async ({
  page,
}) => {
  await page.goto("/settings");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  await chooseFile(page, await (await downloading).path());
  const confirmation = page.getByRole("alertdialog");
  const importButton = page.getByRole("button", { name: "Import" });
  // Counted as they happen, as Playwright hears of a file picker only later.
  await page.evaluate(() => {
    document.addEventListener(
      "click",
      ({ target }) => {
        if (!(target instanceof HTMLInputElement)) return;
        document.body.dataset.pickers = "opened";
      },
      true,
    );
  });
  await confirmation
    .getByRole("button", { name: "Replace everything" })
    .focus();

  await page.keyboard.down("Enter");
  await expect(importButton).toBeFocused();
  // A key that is already down repeats, as when the person holds it.
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");

  await expect(page.locator("body")).not.toHaveAttribute("data-pickers");
});

// Next.js keeps Settings, hidden, and the confirmation isn't inside its page.
test("Back leaves the confirmation of an import behind", async ({ page }) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await page.getByRole("link", { name: "Settings" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  await chooseFile(page, await (await downloading).path());
  await expect(page.getByRole("alertdialog")).toBeVisible();

  await page.goBack();

  await expect(
    page.getByRole("heading", { name: "Trip to Rome" }),
  ).toBeVisible();
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await page.goForward();
  await expect(page.getByRole("button", { name: "Import" })).toBeVisible();
  await expect(page.getByRole("alertdialog")).toBeHidden();
});
