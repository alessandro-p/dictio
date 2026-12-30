import type { Locator, Page } from "@playwright/test";

/** Opens the New entry sheet from a glossary's + button. */
export async function openNewEntry(page: Page) {
  await page.getByRole("button", { name: "New entry" }).click();
  return page.getByRole("dialog", { name: "New entry" });
}

/** Opens the New entry sheet from home's + button, once there is a glossary. */
export async function openNewEntryFromHome(page: Page) {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("menuitem", { name: "New entry" }).click();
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
