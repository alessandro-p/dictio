import type { Locator, Page } from "@playwright/test";

/** Opens the New glossary sheet from home's + button. */
export async function openNewGlossary(page: Page) {
  await page.getByRole("button", { name: "New glossary" }).click();
  return page.getByRole("dialog", { name: "New glossary" });
}

export async function createGlossary(page: Page, name: string) {
  await saveGlossary(await openNewGlossary(page), name);
}

/** Fills and saves an open glossary form. */
export async function saveGlossary(sheet: Locator, name: string) {
  await sheet.getByLabel("Name").fill(name);
  await sheet.getByLabel("First language").selectOption("Italian");
  await sheet.getByLabel("Destination language").selectOption("English");
  await sheet.getByRole("button", { name: "Create glossary" }).click();
}
