import { devices, expect, test, type Page } from "@playwright/test";

import {
  addEntry,
  openNewEntry,
  openNewEntryFromHome,
  saveEntry,
} from "./new-entry";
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
  // By role, as the glossary's own count is still on the page, hidden.
  await expect(page.getByRole("listitem").getByText("1 entry")).toBeVisible();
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

test("closing an entry's edit form keeps the scroll position, and gives Edit focus back", async ({
  page,
}) => {
  await openLargeGlossary(page, 120);
  await term(page, 45).scrollIntoViewIfNeeded();
  await expect(page.getByRole("listitem")).toHaveCount(100);
  const edit = page.getByRole("button", { name: "Edit term 080" });
  await edit.scrollIntoViewIfNeeded();
  const position = await scrollTop(page);
  const sheet = page.getByRole("dialog", { name: "Edit entry" });

  await edit.click();
  await expect(sheet.getByLabel("Term", { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(edit).toBeFocused();
  await expect.poll(() => scrollTop(page)).toBe(position);

  await edit.click();
  await sheet.getByLabel("Note").fill("Changed");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Changed")).toBeVisible();
  await expect(edit).toBeFocused();
  await expect.poll(() => scrollTop(page)).toBe(position);
});

/** Renames an entry by its card, and waits for its form to close. */
async function renameEntry(page: Page, from: string, to: string) {
  await page.getByRole("button", { name: `Edit ${from}` }).click();
  const sheet = page.getByRole("dialog", { name: "Edit entry" });
  await sheet.getByLabel("Term", { exact: true }).fill(to);
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: `Edit ${from}` })).toBeHidden();
}

for (const [screen, viewport] of Object.entries({
  phone: devices["Pixel 7"].viewport,
  wide: devices["Desktop Chrome"].viewport,
})) {
  test.describe(`after an edit that moves a card, on a ${screen} screen`, () => {
    test.use({ viewport });

    test("focus goes along within the loaded cards, and to New entry from past them, without a scroll", async ({
      page,
    }) => {
      await openLargeGlossary(page, 200);
      await term(page, 20).scrollIntoViewIfNeeded();
      const position = await scrollTop(page);
      expect(position).toBeGreaterThan(1000);

      await renameEntry(page, "term 020", "term 022b");
      await expect(
        page.getByRole("button", { name: "Edit term 022b" }),
      ).toBeFocused();
      await expect.poll(() => scrollTop(page)).toBe(position);

      await renameEntry(page, "term 021", "zebra");
      await expect(
        page.getByRole("button", { name: "New entry" }),
      ).toBeFocused();
      await expect.poll(() => scrollTop(page)).toBe(position);
    });

    test("focus goes to the search field when the card moves past the loaded results, without a scroll", async ({
      page,
    }) => {
      await openLargeGlossary(page, 200);
      await page.getByRole("link", { name: "Search this glossary" }).click();
      await expect(page.getByText("200 entries found")).toBeAttached();
      const edit = page.getByRole("button", { name: "Edit term 020" });
      await edit.scrollIntoViewIfNeeded();
      const position = await scrollTop(page);
      expect(position).toBeGreaterThan(1000);

      await renameEntry(page, "term 020", "zebra");
      await expect(page.getByRole("searchbox")).toBeFocused();
      await expect.poll(() => scrollTop(page)).toBe(position);
    });
  });
}

test("a term that exists leads from home to its entry's edit form, and Back leads home", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  await saveEntry(await openNewEntryFromHome(page), "Casa", "home");

  await page.getByRole("link", { name: "Edit the existing entry" }).click();
  const edit = page.getByRole("dialog", { name: "Edit entry" });
  await expect(edit.getByLabel("Term", { exact: true })).toHaveValue("casa");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await edit.getByRole("button", { name: "Close" }).click();

  await expect(edit).toBeHidden();
  await expect(
    page.getByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "Your glossaries" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("in its glossary, a term that exists leads to its edit form in one history entry", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
  const glossaryUrl = page.url();
  await addEntry(page, "Casa", "home");

  await page.getByRole("link", { name: "Edit the existing entry" }).click();
  const edit = page.getByRole("dialog", { name: "Edit entry" });
  await expect(edit.getByLabel("Term", { exact: true })).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await edit.getByRole("button", { name: "Close" }).click();

  await expect(edit).toBeHidden();
  await expect(page).toHaveURL(glossaryUrl);
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("focus moving through the cards is never behind the Undo bar", async ({
  page,
}) => {
  await openLargeGlossary(page, 40);
  await page.getByRole("button", { name: "Delete term 001" }).click();
  const bar = page.getByRole("region", { name: "Deleted entry" });
  await expect(bar.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.getByRole("button", { name: "Edit term 002" }).focus();

  for (let press = 0; press < 60; press++) {
    await page.keyboard.press("Tab");
    const focused = await page.locator(":focus").boundingBox();
    const barBox = await bar.boundingBox();
    expect(focused && barBox && focused.y + focused.height).toBeLessThan(
      barBox?.y ?? 0,
    );
  }
});

test("dismissing the Undo bar keeps the scroll position", async ({ page }) => {
  await openLargeGlossary(page, 40);
  await page.getByRole("button", { name: "Delete term 002" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await term(page, 35).scrollIntoViewIfNeeded();
  const position = await scrollTop(page);
  expect(position).toBeGreaterThan(1000);

  await page.getByRole("button", { name: "Dismiss" }).click();

  await expect(
    page.getByRole("button", { name: "Edit term 003" }),
  ).toBeFocused();
  expect(await scrollTop(page)).toBe(position);
});

// The slow one is for a system set to wait long for a double click.
for (const delay of [100, 700]) {
  test(`a double click on Delete, ${delay}ms a click, deletes one entry`, async ({
    page,
  }) => {
    await openLargeGlossary(page, 3);

    // The next card takes the place of the first between the two clicks.
    await page
      .getByRole("button", { name: "Delete term 001" })
      .dblclick({ delay });

    await expect(page.getByText("2 entries")).toBeVisible();
    // Long enough for a second delete, if there were one.
    await page.waitForTimeout(300);
    await expect(page.getByText("2 entries")).toBeVisible();
  });
}

test("double-clicking a word on a card or in a field selects it", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa grande", "house");
  await page
    .getByRole("heading", { name: "casa grande" })
    .dblclick({ position: { x: 10, y: 10 } });
  const selection = () => page.evaluate(() => getSelection()?.toString());
  expect((await selection())?.trim()).toBe("casa");

  await page.getByRole("button", { name: "Edit casa grande" }).click();
  await page
    .getByLabel("Term", { exact: true })
    .dblclick({ position: { x: 20, y: 20 } });
  expect((await selection())?.trim()).toBe("casa");
});

// They go by the + button, which only a phone has.
test.describe("on a phone", () => {
  test.use({ viewport: devices["Pixel 7"].viewport });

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

  // The menu gives focus back to + as it closes, just as the sheet takes it.
  test("New entry from home's menu takes focus, and adds to the glossary used last", async ({
    page,
  }) => {
    await page.goto("/");
    await createGlossary(page, "Trip to Rome");
    await addEntry(page, "casa", "house");
    await expect(page.getByRole("heading", { name: "casa" })).toBeVisible();
    await page.getByRole("link", { name: "Back to your glossaries" }).click();

    const sheet = await openNewEntryFromHome(page);
    const picker = sheet.getByLabel("Glossary");
    await expect(picker).toBeFocused();
    await expect(picker.locator("option:checked")).toHaveText("Trip to Rome");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(picker).toBeFocused();
    await saveEntry(sheet, "mela", "apple");

    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("listitem").getByText("2 entries"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add", exact: true }),
    ).toBeFocused();
  });

  test("the Undo bar stays while going home, and Undo gives focus back", async ({
    page,
  }) => {
    await page.goto("/");
    await createGlossary(page, "Trip to Rome");
    await addEntry(page, "casa", "house");
    const undo = page.getByRole("button", { name: "Undo" });
    await page.getByRole("button", { name: "Delete casa" }).click();
    await expect(page.getByText("No entries yet")).toBeVisible();
    await expect(undo).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Edit casa" })).toBeFocused();

    await page.getByRole("button", { name: "Delete casa" }).click();
    await page.getByRole("link", { name: "Back to your glossaries" }).click();
    // By role, as the glossary's own count is still on the page, hidden.
    const glossary = page.getByRole("listitem");
    await expect(glossary.getByText("0 entries")).toBeVisible();
    await undo.click();

    await expect(glossary.getByText("1 entry")).toBeVisible();
    await expect(undo).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Add", exact: true }),
    ).toBeFocused();
  });
});
