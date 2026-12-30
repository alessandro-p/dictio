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

  const paintedDialogs = await recordPaints(page, "[role=dialog]");
  await page.goBack();
  await expect(card(page, "Trip to Rome")).toBeVisible();
  await page.waitForTimeout(300);

  expect(await paintedDialogs()).toEqual([]);
  await expect(page).toHaveURL("/");
});

/** Records the text of every such element painted from here on, however briefly. */
async function recordPaints(page: Page, selector: string) {
  await page.evaluate((watched) => {
    const painted = new Set<string>();
    Object.assign(window, { painted });
    const look = () => {
      for (const element of document.querySelectorAll(watched)) {
        if (element.checkVisibility()) painted.add(element.textContent);
      }
      requestAnimationFrame(look);
    };
    look();
  }, selector);
  return () =>
    page.evaluate(() => [
      ...(window as unknown as { painted: Set<string> }).painted,
    ]);
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Glossary settings" }).click();
  return page.getByRole("dialog", { name: "Glossary settings" });
}

test("a glossary renamed in its settings has its new name on home", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  const settings = await openSettings(page);

  await settings.getByLabel("Name").fill("Trip to Milan");
  await settings.getByRole("button", { name: "Save" }).click();

  await expect(settings).toBeHidden();
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Milan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Glossary settings" }),
  ).toBeFocused();
  await page.goBack();
  await expect(card(page, "Trip to Milan")).toBeVisible();
});

test("asking to delete a glossary dims its settings", async ({ page }) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await openSettings(page);

  await page.getByRole("button", { name: "Delete glossary" }).click();

  // Nothing a person reads or a role tells of a backdrop.
  const backdrop = page.locator("[data-slot=alert-dialog-overlay]");
  await expect(backdrop).toBeVisible();
  expect(await backdrop.boundingBox()).toMatchObject({
    x: 0,
    y: 0,
    ...page.viewportSize(),
  });
});

test("on a slow connection, deleting a glossary never says it isn't here on the way home", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(page).toHaveURL(/\/glossary\?id=/);
  // Home isn't in memory after a reload, and Next.js has to fetch it.
  await page.route(/[?&]_rsc=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.reload();
  await openSettings(page);
  await page.getByRole("button", { name: "Delete glossary" }).click();
  const paintedHeadings = await recordPaints(page, "h1");

  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();

  await expect(
    page.getByRole("heading", { name: "Welcome to dictio" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/");
  expect(await paintedHeadings()).not.toContain("This glossary isn't here");

  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "This glossary isn't here" }),
  ).toBeVisible();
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
