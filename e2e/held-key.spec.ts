import { devices, expect, test, type Page } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const field = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true });
const form = (page: Page, name: string) => page.getByRole("dialog", { name });

/**
 * Presses a key and holds it: once `settled` says that the press has done what
 * it does, the key repeats three times, with time for each to do something too.
 */
async function hold(page: Page, key: string, settled: () => Promise<void>) {
  await page.keyboard.down(key);
  await settled();
  for (let repeat = 0; repeat < 3; repeat++) {
    await page.keyboard.down(key);
    await page.waitForTimeout(100);
  }
  await page.keyboard.up(key);
}

async function openGlossary(page: Page) {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
}

test("a held Enter on Edit opens the form, and doesn't submit it", async ({
  page,
}) => {
  await openGlossary(page);
  await button(page, "Edit casa").focus();

  await hold(page, "Enter", () => expect(field(page, "Term")).toBeFocused());

  await expect(form(page, "Edit entry")).toBeVisible();
  await expect(field(page, "Term")).toBeFocused();
  // The next press is a new one.
  await page.keyboard.press("Enter");
  await expect(form(page, "Edit entry")).toBeHidden();
});

test("a held Enter on Add tag adds one tag, and keeps the form open", async ({
  page,
}) => {
  await openGlossary(page);
  await button(page, "Edit casa").click();
  await field(page, "Term").fill("cas");
  await button(page, "Add tag").focus();

  await hold(page, "Enter", () => expect(field(page, "Tag 1")).toBeFocused());

  await expect(form(page, "Edit entry")).toBeVisible();
  await expect(field(page, "Tag 1")).toBeFocused();
  await expect(field(page, "Tag 2")).toHaveCount(0);
  await expect(field(page, "Term")).toHaveValue("cas");
});

test("a held Enter adds lines to the text area it was pressed in, not to one it adds", async ({
  page,
}) => {
  await openGlossary(page);
  await button(page, "Edit casa").click();
  await field(page, "Note").focus();

  await hold(page, "Enter", () => Promise.resolve());
  await expect(field(page, "Note")).toHaveValue("\n".repeat(4));

  await button(page, "Add example sentence").focus();
  const sentence = field(page, "Example sentence 1");
  await hold(page, "Enter", () => expect(sentence).toBeFocused());
  await expect(sentence).toHaveValue("");
});

test("a held Enter in a field submits its form once", async ({ page }) => {
  await openGlossary(page);
  await button(page, "New entry").click();
  await field(page, "Term").focus();
  const errors = form(page, "New entry").getByRole("alert");

  await hold(page, "Enter", async () => {
    await expect(errors).toHaveCount(2);
    await field(page, "Translation 1").focus();
  });

  // Another save would have gone back to the first field that is wrong.
  await expect(field(page, "Translation 1")).toBeFocused();
});

test("a held letter still repeats in a field", async ({ page }) => {
  await openGlossary(page);
  await button(page, "New entry").click();
  await field(page, "Term").focus();

  await hold(page, "a", () => Promise.resolve());

  await expect(field(page, "Term")).toHaveValue("aaaa");
});

test("a held Enter on the search link opens search once", async ({ page }) => {
  await openGlossary(page);
  await page.getByRole("link", { name: "Search every glossary" }).focus();

  await hold(page, "Enter", () =>
    expect(page.getByRole("searchbox")).toBeFocused(),
  );

  // In one history entry, which one Back leaves.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
});

test.describe("on a phone with a keyboard", () => {
  test.use({ viewport: devices["Pixel 7"].viewport });

  test("a held Enter on + opens its menu, and chooses nothing", async ({
    page,
  }) => {
    await openGlossary(page);
    await page.getByRole("link", { name: "Back to your glossaries" }).click();
    await button(page, "Add").focus();
    const item = page.getByRole("menuitem", { name: "New entry" });

    await hold(page, "Enter", () => expect(item).toBeFocused());

    await expect(item).toBeFocused();
    await expect(page).toHaveURL("/");
  });

  // A menu's items act as Space goes down, where buttons wait for it to go up.
  test("a held Space on New glossary opens its form, and types nothing there", async ({
    page,
  }) => {
    await openGlossary(page);
    await page.getByRole("link", { name: "Back to your glossaries" }).click();
    await button(page, "Add").press("Enter");
    const item = page.getByRole("menuitem", { name: "New glossary" });
    await item.focus();
    const name = form(page, "New glossary").getByLabel("Name", { exact: true });

    await hold(page, "Space", () => expect(name).toBeFocused());

    await expect(name).toHaveValue("");
  });
});
