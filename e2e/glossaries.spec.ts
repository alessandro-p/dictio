import { expect, test, type Page } from "@playwright/test";

import { createGlossary, openNewGlossary } from "./new-glossary";

function card(page: Page, name: string) {
  return page
    .getByRole("region", { name: "Your glossaries" })
    .getByRole("link", { name });
}

test("a new glossary opens, and is still there after a reload", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(page).toHaveURL(/\/glossary\?id=/);

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await card(page, "Trip to Rome").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeVisible();
});

test("a glossary created in one tab appears in another", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Welcome to dictio" }),
  ).toBeVisible();
  const otherTab = await context.newPage();
  await otherTab.goto("/");

  await createGlossary(otherTab, "Trip to Rome");

  await expect(card(page, "Trip to Rome")).toBeVisible();
});

// Next.js and Chromium keep the sheet's history entry through a reload.
test("a sheet reopens on reload, and closing it leaves its history entry", async ({
  page,
}) => {
  await page.goto("/");
  const plus = page.getByRole("button", { name: "New glossary" });
  const sheet = await openNewGlossary(page);

  await page.reload();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();

  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL("/");
  await expect(plus).toBeFocused();
  await page.goForward();
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(plus).toBeFocused();
});

test("closing a sheet that a link opened stays on home", async ({ page }) => {
  await page.goto("/?sheet=new-glossary");
  const sheet = page.getByRole("dialog", { name: "New glossary" });

  await sheet.getByRole("button", { name: "Close" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "New glossary" }),
  ).toBeFocused();
});

test("a double click on close doesn't leave home as well", async ({ page }) => {
  await page.goto("/glossary");
  await page.getByRole("link", { name: "Go to your glossaries" }).click();
  const sheet = await openNewGlossary(page);

  await sheet.getByRole("button", { name: "Close" }).evaluate((close) => {
    (close as HTMLElement).click();
    (close as HTMLElement).click();
  });

  await expect(sheet).toBeHidden();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL("/");
});

// Home stays mounted, hidden, while the glossary is on screen.
test("the sheet a glossary was created in is gone on the way back to home", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Records every dialog that is painted from here on, however briefly.
  await page.evaluate(() => {
    const painted: number[] = [];
    Object.assign(window, { painted });
    const look = () => {
      const dialog = document.querySelector("[role=dialog]");
      if (dialog?.checkVisibility()) painted.push(performance.now());
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goBack();
  await expect(card(page, "Trip to Rome")).toBeVisible();
  await page.waitForTimeout(300);

  expect(
    await page.evaluate(() => (window as unknown as { painted: [] }).painted),
  ).toEqual([]);
  await expect(page).toHaveURL("/");
});

test("a tab is blocked when another one upgrades the database", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeVisible();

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
