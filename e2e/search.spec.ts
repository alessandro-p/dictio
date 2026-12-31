import { devices, expect, test, type Page } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

/** Home's link to search, which a wide screen has in its top bar. */
const everyGlossaryLink = (page: Page) =>
  page.getByRole("link", { name: "Search every glossary" });

/** The link in a glossary, which filters by it. */
const thisGlossaryLink = (page: Page) =>
  page.getByRole("link", { name: "Search this glossary" });

const searchField = (page: Page) => page.getByRole("searchbox");

const filter = (page: Page, name: "Glossary" | "Tag") =>
  page.getByRole("combobox", { name });

const prompt = (page: Page) => page.getByText("Find an entry by its term");

async function createGlossaryWithEntry(page: Page) {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "caffè", "coffee");
  await expect(page.getByRole("heading", { name: "caffè" })).toBeVisible();
}

const SCREENS = {
  phone: devices["Pixel 7"].viewport,
  wide: devices["Desktop Chrome"].viewport,
};

for (const [screen, viewport] of Object.entries(SCREENS)) {
  test.describe(`on a ${screen} screen`, () => {
    test.use({ viewport });

    test("search opens with its field focused, and the query never reaches a URL", async ({
      page,
    }) => {
      await createGlossaryWithEntry(page);
      await thisGlossaryLink(page).click();
      await expect(searchField(page)).toBeFocused();
      await expect(filter(page, "Glossary")).toHaveValue("Trip to Rome");
      await expect(page).toHaveURL("/search");
      const requested: string[] = [];
      page.on("request", (request) => requested.push(request.url()));

      await page.keyboard.type("caffe");

      const edit = page.getByRole("button", { name: "Edit caffè" });
      await edit.click();
      const sheet = page.getByRole("dialog", { name: "Edit entry" });
      await sheet.getByLabel("Note").fill("Strong");
      await sheet.getByRole("button", { name: "Save" }).click();
      await expect(sheet).toBeHidden();
      await expect(page.getByRole("main").getByText("Strong")).toBeVisible();
      await expect(edit).toBeFocused();
      await expect(searchField(page)).toHaveValue("caffe");
      await expect(page).toHaveURL("/search");
      expect(requested.filter((url) => url.includes("caff"))).toEqual([]);

      await page.getByRole("link", { name: "Back to your glossaries" }).click();
      await everyGlossaryLink(page).click();
      await expect(searchField(page)).toBeFocused();
    });

    // Next.js keeps the screen mounted, hidden, once the person has left it.
    test("coming back finds the search as it was, and opening it anew starts afresh", async ({
      page,
    }) => {
      await createGlossaryWithEntry(page);
      await thisGlossaryLink(page).click();
      await searchField(page).fill("coffee");
      await expect(
        page.getByRole("button", { name: "Edit caffè" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Back to your glossaries" }).click();
      await expect(
        page.getByRole("heading", { name: "Your glossaries" }),
      ).toBeVisible();

      await page.goBack();
      await expect(searchField(page)).toHaveValue("coffee");
      await expect(filter(page, "Glossary")).toHaveValue("Trip to Rome");
      await expect(
        page.getByRole("button", { name: "Edit caffè" }),
      ).toBeVisible();
      await expect(searchField(page)).not.toBeFocused();

      await page.goForward();
      await everyGlossaryLink(page).click();
      await expect(searchField(page)).toBeFocused();
      await expect(searchField(page)).toHaveValue("");
      await expect(filter(page, "Glossary")).toHaveValue("");
      await expect(prompt(page)).toBeVisible();
    });

    test("a link straight to search opens it with its field focused", async ({
      page,
    }) => {
      await page.goto("/search");

      await expect(prompt(page)).toBeVisible();
      await expect(searchField(page)).toBeFocused();
    });

    test("leaving a picker with Tab closes its list and brings back the page", async ({
      page,
    }) => {
      await page.goto("/search");
      await expect(searchField(page)).toBeFocused();
      await expect(filter(page, "Tag")).toBeVisible();
      // To the Glossary field, then to the Tag field, the page's last stop.
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(filter(page, "Tag")).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(page.getByText("No tags found")).toBeVisible();
      // While it is open, the rest of the page is hidden from screen readers.
      await expect(searchField(page)).toHaveCount(0);

      await page.keyboard.press("Tab");

      await expect(page.getByText("No tags found")).toBeHidden();
      await expect(filter(page, "Tag")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await expect(searchField(page)).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Back to your glossaries" }),
      ).toBeVisible();
    });

    // Chromium drops a selection that was pressed on, after the click.
    test("typing after a click on a picker that has focus replaces its choice", async ({
      page,
    }) => {
      await createGlossaryWithEntry(page);
      await thisGlossaryLink(page).click();
      const glossary = filter(page, "Glossary");
      await glossary.click();
      await page.getByRole("option", { name: "Trip to Rome" }).click();
      await expect(page.getByRole("listbox")).toBeHidden();
      await expect(glossary).toBeFocused();

      await glossary.click();
      await page.keyboard.type("Ro");

      await expect(glossary).toHaveValue("Ro");
    });
  });
}
