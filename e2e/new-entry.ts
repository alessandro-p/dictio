import type { Page } from "@playwright/test";

/** Opens the New entry sheet from a glossary's + button. */
export async function openNewEntry(page: Page) {
  await page.getByRole("button", { name: "New entry" }).click();
  return page.getByRole("dialog", { name: "New entry" });
}

export async function addEntry(page: Page, term: string, translation: string) {
  const sheet = await openNewEntry(page);
  await sheet.getByLabel("Term", { exact: true }).fill(term);
  await sheet.getByLabel("Translation 1", { exact: true }).fill(translation);
  await sheet.getByRole("button", { name: "Save" }).click();
}
