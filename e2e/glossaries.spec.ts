import { expect, test, type Page } from "@playwright/test";

async function createGlossary(page: Page, name: string) {
  const form = page.getByRole("form", { name: "New glossary" });
  await form.getByLabel("Name").fill(name);
  await form.getByLabel("First language").selectOption("Italian");
  await form.getByLabel("Destination language").selectOption("English");
  await form.getByRole("button", { name: "Create glossary" }).click();
}

function glossary(page: Page, name: string) {
  return page
    .getByRole("region", { name: "Your glossaries" })
    .getByRole("heading", { name });
}

test("a glossary is still there after a reload", async ({ page }) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(glossary(page, "Trip to Rome")).toBeVisible();

  await page.reload();

  await expect(glossary(page, "Trip to Rome")).toBeVisible();
});

test("a glossary created in one tab appears in another", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.getByText("No glossaries yet.")).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto("/");

  await createGlossary(otherTab, "Trip to Rome");

  await expect(glossary(page, "Trip to Rome")).toBeVisible();
});

test("a tab is blocked when another one upgrades the database", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(glossary(page, "Trip to Rome")).toBeVisible();

  // Stands in for a newer dictio, whose database version is higher.
  const otherTab = await context.newPage();
  await otherTab.goto("/");
  await otherTab.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("dictio", 1000);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          request.result.close();
          resolve();
        };
      }),
  );

  const notice = page.getByRole("alertdialog", {
    name: "dictio was updated in another tab. Reload to keep going.",
  });
  await expect(notice).toBeVisible();
  await expect(notice.getByRole("button", { name: "Reload" })).toBeVisible();
});
