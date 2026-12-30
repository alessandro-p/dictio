import { expect, test, type Page } from "@playwright/test";

import { addEntry, openNewEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

/** A new glossary with this many entries, "term 001" and so on, on screen. */
async function openLargeGlossary(page: Page, entryCount: number) {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await expect(page).toHaveURL(/\/glossary\?id=/);
  const id = new URL(page.url()).searchParams.get("id");
  // Straight into the database: one by one through the sheet takes minutes.
  await page.evaluate(
    ({ id, entryCount }) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("dictio");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("entries", "readwrite");
          for (let entry = 1; entry <= entryCount; entry++) {
            const term = `term ${String(entry).padStart(3, "0")}`;
            transaction.objectStore("entries").add({
              id: crypto.randomUUID(),
              glossaryId: id,
              term,
              termKey: term,
              translations: ["translation"],
              exampleSentences: [],
              note: "",
              tags: [],
            });
          }
          transaction.onabort = () => reject(transaction.error);
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    { id, entryCount },
  );
  await page.reload();
  await expect(page.getByText(`${entryCount} entries`)).toBeVisible();
}

function term(page: Page, position: number) {
  const name = `term ${String(position).padStart(3, "0")}`;
  // Hidden from screen readers, the cards are still there behind a sheet.
  return page.getByRole("heading", { name, includeHidden: true });
}

const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

test("an entry added to a glossary is still there after a reload", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("button", { name: "New entry" })).toBeFocused();

  await page.reload();

  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
  await expect(page.getByText("house")).toBeVisible();
  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await expect(page.getByText("1 entry")).toBeVisible();
});

test("scrolling a large glossary to the end shows every entry", async ({
  page,
}) => {
  await openLargeGlossary(page, 120);
  await expect(page.getByRole("listitem")).toHaveCount(50);

  // Near the bottom is enough: the next cards come before the last one shows.
  await term(page, 45).scrollIntoViewIfNeeded();
  await expect(page.getByRole("listitem")).toHaveCount(100);

  await term(page, 100).scrollIntoViewIfNeeded();
  await term(page, 120).scrollIntoViewIfNeeded();
  await expect(term(page, 120)).toBeInViewport();
});

test("opening and closing a sheet keeps the scroll position", async ({
  page,
}) => {
  await openLargeGlossary(page, 120);
  await term(page, 45).scrollIntoViewIfNeeded();
  await expect(page.getByRole("listitem")).toHaveCount(100);
  await term(page, 80).scrollIntoViewIfNeeded();
  const position = await scrollTop(page);
  expect(position).toBeGreaterThan(1000);

  const sheet = await openNewEntry(page);
  await expect(sheet).toBeVisible();
  await expect(term(page, 80)).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect.poll(() => scrollTop(page)).toBe(position);

  await openNewEntry(page);
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect.poll(() => scrollTop(page)).toBe(position);

  await addEntry(page, "zucca", "pumpkin");
  await expect(sheet).toBeHidden();
  await expect(page.getByText("121 entries")).toBeAttached();
  // Long enough for a late scroll, if there were one.
  await page.waitForTimeout(300);
  expect(await scrollTop(page)).toBe(position);
});
