import { expect, type Locator, type Page } from "@playwright/test";

/** Opens New entry from a glossary's button for it, which is a + on a phone. */
export async function openNewEntry(page: Page) {
  await page.getByRole("button", { name: "New entry" }).click();
  return page.getByRole("dialog", { name: "New entry" });
}

/**
 * Opens New entry from home, once there is a glossary: from the + button's menu
 * on a phone, and from a button of its own on a wide screen.
 */
export async function openNewEntryFromHome(page: Page) {
  // A glossary that the person has just left has a New entry button too.
  await expect(
    page.getByRole("heading", { name: "Your glossaries" }),
  ).toBeVisible();
  const button = page.getByRole("button", { name: /^(Add|New entry)$/ });
  const hasMenu = (await button.getAttribute("aria-haspopup")) === "menu";
  await button.click();
  if (hasMenu) {
    await page.getByRole("menuitem", { name: "New entry" }).click();
  }
  return page.getByRole("dialog", { name: "New entry" });
}

export async function addEntry(page: Page, term: string, translation: string) {
  await saveEntry(await openNewEntry(page), term, translation);
}

/** Fills and saves an open entry form. */
export async function saveEntry(
  sheet: Locator,
  term: string,
  translation: string,
) {
  await sheet.getByLabel("Term", { exact: true }).fill(term);
  await sheet.getByLabel("Translation 1", { exact: true }).fill(translation);
  await sheet.getByRole("button", { name: "Save" }).click();
}
