import { expect, test, type Locator, type Page } from "@playwright/test";

import { addEntry, openNewEntry, openNewEntryFromHome } from "./new-entry";
import { chooseFile } from "./seed";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const LONG_NAME = "x".repeat(80);

const ITALIAN_TERMS = ["appuntamento", "arrivederci", "casa"];

const GLOSSARIES = [
  glossaryOf("Italian basics", ITALIAN_TERMS),
  glossaryOf(LONG_NAME, ["mela"]),
];

function glossaryOf(name: string, terms: string[]) {
  return {
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
    tint: "coral",
    entries: terms.map((term) => ({
      term,
      translations: ["in English"],
      exampleSentences: [],
      note: "",
      tags: ["everyday"],
    })),
  };
}

/** Has every page load with text at this size, as a person's settings would. */
async function setTextSize(page: Page, percentage: number) {
  await page.addInitScript((size) => {
    addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.fontSize = `${size}%`;
    });
  }, percentage);
}

async function importGlossaries(page: Page, glossaries = GLOSSARIES) {
  await page.goto("/settings");
  await chooseFile(page, glossaries);
  await page.getByRole("button", { name: "Replace everything" }).click();
  await expect(page.getByText(/^Imported \d+ glossar/)).toBeVisible();
}

/**
 * What is wrong on the page, or in the dialog over it: controls past the edge
 * of the screen, behind something even once scrolled to, or too small for their
 * text; placeholders cut off; words of titles and of the Undo bar that go on on
 * another line; and a page wider than the screen.
 */
async function layoutProblems(page: Page) {
  return page.evaluate(() => {
    const problems: string[] = [];
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth) problems.push("page scrolls sideways");

    const isVisible = (element: Element) => element.checkVisibility();
    const root =
      [...document.querySelectorAll("[role=dialog]")].find(isVisible) ??
      document.body;
    const controls = [
      ...root.querySelectorAll(
        "a, button, input:not([aria-hidden=true]), select, textarea, label:has([role=radio])",
      ),
    ].filter(isVisible);
    if (controls.length === 0) problems.push("no controls");
    for (const control of controls) {
      control.scrollIntoView({ block: "center" });
      // That scrolls sideways too, even what a person can't scroll.
      for (let box = control.parentElement; box; box = box.parentElement) {
        box.scrollLeft = 0;
      }
      const { left, right, top, bottom } = control.getBoundingClientRect();
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      const isCovered = [
        document.elementFromPoint(left + 4, y),
        document.elementFromPoint(right - 4, y),
        document.elementFromPoint(x, top + 4),
        document.elementFromPoint(x, bottom - 4),
      ].some((element) => !control.contains(element));
      // A field scrolls to the rest of what is typed in it. The text itself is
      // measured, as an ::after that makes a link taller to tap overflows too.
      const style = getComputedStyle(control);
      let isTooSmall = false;
      if (!control.matches("input, textarea, select")) {
        const range = document.createRange();
        range.selectNodeContents(control);
        const text = range.getBoundingClientRect();
        isTooSmall =
          control.scrollWidth > control.clientWidth ||
          text.top < top + parseFloat(style.paddingTop) - 1 ||
          text.bottom > bottom - parseFloat(style.paddingBottom) + 1;
      }
      const label = (control as HTMLInputElement).labels?.[0];
      const name = control.ariaLabel ?? (label ?? control).textContent;
      if (isCovered || isTooSmall) problems.push(`control: ${name}`);

      // Nothing scrolls to the rest of a placeholder, or of a select's.
      let placeholder = "";
      if (control instanceof HTMLInputElement && !control.value) {
        placeholder = control.placeholder;
      } else if (control instanceof HTMLSelectElement && !control.value) {
        placeholder = control.selectedOptions[0]?.text ?? "";
      }
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("No canvas to measure text with");
      context.font = style.font;
      // Not clientWidth, which leaves the padding out of an input's only.
      const room =
        (control as HTMLElement).offsetWidth -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth) -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      if (context.measureText(placeholder).width > room) {
        problems.push(`placeholder: ${placeholder}`);
      }
    }

    const titles = root.querySelectorAll("h1, h2, h3, section[aria-label] p");
    for (const title of [...titles].filter(isVisible)) {
      const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode as Text;
        for (const { index, 0: word } of text.data.matchAll(/[^\s“”]+/g)) {
          const range = document.createRange();
          range.setStart(text, index);
          range.setEnd(text, index + word.length);
          if (range.getClientRects().length > 1) {
            problems.push(`word: ${word}`);
          }
        }
      }
    }
    return problems;
  });
}

test("text at 200% leaves every control whole and no title's words broken", async ({
  page,
}) => {
  await setTextSize(page, 200);
  await importGlossaries(page);
  expect.soft(await layoutProblems(page), "Settings").toEqual([]);

  await page.goto("/");
  const glossary = page.getByRole("link", {
    name: "Italian basics",
    exact: true,
  });
  await expect(glossary).toBeVisible();
  expect.soft(await layoutProblems(page), "home").toEqual([
    // Too long for one line.
    `word: ${LONG_NAME}`,
  ]);

  const entrySheet = await openNewEntryFromHome(page);
  await entrySheet.getByLabel("Glossary").selectOption("");
  expect.soft(await layoutProblems(page), "New entry from home").toEqual([]);
  await entrySheet.getByRole("button", { name: "Close" }).click();
  await expect(entrySheet).toBeHidden();

  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("menuitem", { name: "New glossary" }).click();
  const glossarySheet = page.getByRole("dialog", { name: "New glossary" });
  await expect(glossarySheet).toBeVisible();
  expect.soft(await layoutProblems(page), "New glossary").toEqual([]);
  await glossarySheet.getByRole("button", { name: "Close" }).click();
  await expect(glossarySheet).toBeHidden();

  await glossary.click();
  const deleteButton = page.getByRole("button", { name: "Delete arrivederci" });
  await expect(deleteButton).toBeVisible();
  expect.soft(await layoutProblems(page), "the glossary").toEqual([]);

  const sheet = await openNewEntry(page);
  for (const item of ["translation", "example sentence", "tag"]) {
    await sheet.getByRole("button", { name: `Add ${item}` }).click();
  }
  await expect(
    sheet.getByRole("button", { name: "Remove translation 2" }),
  ).toBeVisible();
  expect.soft(await layoutProblems(page), "the entry form").toEqual([]);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  await deleteButton.click();
  const bar = page.getByRole("region", { name: "Deleted entry" });
  await expect(bar.getByRole("button", { name: "Undo" })).toBeVisible();
  expect.soft(await layoutProblems(page), "the Undo bar").toEqual([]);

  await page.getByRole("link", { name: "Train Italian basics" }).click();
  const reveal = page.getByRole("button", { name: "Show translations" });
  await expect(reveal).toBeVisible();
  expect.soft(await layoutProblems(page), "training").toEqual([]);
  await reveal.click();
  const missed = page.getByRole("button", { name: "I didn't" });
  await expect(missed).toBeVisible();
  expect.soft(await layoutProblems(page), "the answers").toEqual([]);
  // With the keyboard, as a tap this soon on the same spot is a double tap.
  await missed.press("Enter");
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByText("Entries you missed")).toBeVisible();
  expect.soft(await layoutProblems(page), "the end of training").toEqual([]);

  await page.goto("/search");
  await expect(page.getByRole("combobox", { name: "Tag" })).toBeVisible();
  expect.soft(await layoutProblems(page), "search before typing").toEqual([]);
  await page.getByRole("searchbox").fill("in English");
  await expect(
    page.getByRole("button", { name: "Delete appuntamento" }),
  ).toBeVisible();
  expect.soft(await layoutProblems(page), "search").toEqual([]);
  const filter = page.getByRole("combobox", { name: "Glossary" });
  await filter.click();
  await page.getByRole("option", { name: "Italian basics" }).click();
  await expect(filter).toHaveValue("Italian basics");
  const hiddenWidth = await filter.evaluate(
    (field) => field.scrollWidth - field.clientWidth,
  );
  expect(hiddenWidth, "what the filter cuts off").toBe(0);
});

test("with text at 200%, no training term is broken", async ({ page }) => {
  // Also letters as wide as they are tall, and wide Latin ones.
  const terms = [...ITALIAN_TERMS, "コンピューター", "mammoth"];
  await setTextSize(page, 200);
  await importGlossaries(page, [glossaryOf("Italian basics", terms)]);
  await page.goto("/");
  await page.getByRole("link", { name: "Italian basics", exact: true }).click();
  // Home, which this leaves, has a link with the same name.
  await expect(
    page.getByRole("button", { name: "Delete arrivederci" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Train Italian basics" }).click();

  const reveal = page.getByRole("button", { name: "Show translations" });
  // The cards come in any order.
  for (let card = 1; card <= terms.length; card++) {
    await expect(reveal).toBeVisible();
    expect.soft(await layoutProblems(page)).toEqual([]);
    await reveal.click();
    await page.getByRole("button", { name: "I knew it" }).press("Enter");
  }
});

/** Expects the two to be beside each other, not one below the other. */
async function expectSameRow(first: Locator, second: Locator) {
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  const a = await first.boundingBox();
  const b = await second.boundingBox();
  const isSameRow = !!a && !!b && a.y < b.y + b.height && b.y < a.y + a.height;
  expect.soft(isSameRow, `${first} beside ${second}`).toBe(true);
}

test("at the normal text size, nothing wraps on a phone 320px wide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await importGlossaries(page);

  await page.goto("/");
  const glossary = page.getByRole("link", {
    name: "Italian basics",
    exact: true,
  });
  await expectSameRow(
    glossary,
    page.getByRole("link", { name: "Train Italian basics" }),
  );

  await glossary.click();
  const title = page.getByRole("heading", { level: 1 });
  await expectSameRow(
    title,
    page.getByRole("link", { name: "Back to your glossaries" }),
  );
  await expectSameRow(
    title,
    page.getByRole("button", { name: "Glossary settings" }),
  );
  const edit = page.getByRole("button", { name: "Edit arrivederci" });
  const deleteButton = page.getByRole("button", { name: "Delete arrivederci" });
  await expectSameRow(page.getByRole("heading", { name: "arrivederci" }), edit);
  await expectSameRow(edit, deleteButton);

  const sheet = await openNewEntry(page);
  await sheet.getByRole("button", { name: "Add translation" }).click();
  await expectSameRow(
    sheet.getByText("Translation 2", { exact: true }),
    sheet.getByRole("button", { name: "Remove translation 2" }),
  );
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  await deleteButton.click();
  const bar = page.getByRole("region", { name: "Deleted entry" });
  await expectSameRow(
    bar.getByRole("status"),
    bar.getByRole("button", { name: "Undo" }),
  );

  await page.getByRole("link", { name: "Train Italian basics" }).click();
  await page.getByRole("button", { name: "Show translations" }).click();
  await expectSameRow(
    page.getByRole("button", { name: "I knew it" }),
    page.getByRole("button", { name: "I didn't" }),
  );

  await page.goto("/search");
  await expectSameRow(
    page.getByRole("link", { name: "Back to your glossaries" }),
    page.getByRole("searchbox"),
  );
  await expectSameRow(
    page.getByRole("combobox", { name: "Glossary" }),
    page.getByRole("combobox", { name: "Tag" }),
  );
});

test("with text at 200%, focus moving through the cards is never behind the Undo bar", async ({
  page,
}) => {
  await setTextSize(page, 200);
  await importGlossaries(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Italian basics", exact: true }).click();
  await page.getByRole("button", { name: "Delete arrivederci" }).click();
  // The message about a failure makes the bar as tall as it gets.
  await addEntry(page, "arrivederci", "goodbye");
  await expect(
    page.getByRole("button", { name: "Delete arrivederci" }),
  ).toBeVisible();
  const bar = page.getByRole("region", { name: "Deleted entry" });
  await bar.getByRole("button", { name: "Undo" }).click();
  await expect(
    bar.getByText("This term is already in the glossary."),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.getByRole("link", { name: "Train Italian basics" }).focus();
  for (const term of ["appuntamento", "arrivederci", "casa"]) {
    for (const action of ["Edit", "Delete"]) {
      await page.keyboard.press("Tab");
      const button = page.getByRole("button", { name: `${action} ${term}` });
      await expect(button).toBeFocused();
      const box = await button.boundingBox();
      const barBox = await bar.boundingBox();
      expect(box && barBox && box.y + box.height).toBeLessThan(barBox?.y ?? 0);
    }
  }
});

for (const percentage of [100, 200]) {
  test(`a long name without spaces wraps inside the screen at ${percentage}%`, async ({
    page,
  }) => {
    await setTextSize(page, percentage);
    await importGlossaries(page);
    await page.goto("/");
    await page.getByRole("link", { name: LONG_NAME, exact: true }).click();
    const title = page.getByRole("heading", { level: 1, name: LONG_NAME });
    await expect(title).toBeVisible();

    expect(await layoutProblems(page)).toEqual([`word: ${LONG_NAME}`]);
    // The text itself, which could stick out of its heading.
    const { left, right } = await title.evaluate((heading) => {
      const range = document.createRange();
      range.selectNodeContents(heading);
      return range.getBoundingClientRect();
    });
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(390);
  });
}
