import type { Page } from "@playwright/test";

/** Opens the New glossary sheet from home's + button. */
export async function openNewGlossary(page: Page) {
  await page.getByRole("button", { name: "New glossary" }).click();
  return page.getByRole("dialog", { name: "New glossary" });
}

export async function createGlossary(page: Page, name: string) {
  const sheet = await openNewGlossary(page);
  await sheet.getByLabel("Name").fill(name);
  await sheet.getByLabel("First language").selectOption("Italian");
  await sheet.getByLabel("Destination language").selectOption("English");
  await sheet.getByRole("button", { name: "Create glossary" }).click();
}
