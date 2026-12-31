import { devices, expect, test, type Page } from "@playwright/test";

import { chooseFile } from "./seed";

/** "term 001", "term 002"… so that they sort as they count. */
const term = (position: number) => `term ${String(position).padStart(3, "0")}`;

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
      tags: [],
    })),
  };
}

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const cards = (page: Page) => page.getByRole("main").getByRole("listitem");
const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

/** Imports a glossary of 200 entries and one of 60, and opens the first. */
async function openLongGlossary(page: Page) {
  await page.goto("/settings");
  await chooseFile(page, [
    glossaryOf(
      "Long",
      Array.from({ length: 200 }, (_, index) => term(index + 1)),
    ),
    glossaryOf(
      "Other",
      Array.from({ length: 60 }, (_, index) => `other ${index + 10}`),
    ),
  ]);
  await page.getByRole("button", { name: "Replace everything" }).click();
  await expect(
    page.getByText("Imported 2 glossaries and 260 entries."),
  ).toBeVisible();
  await page.goto("/");
  await openFromHome(page, "Long");
}

async function openFromHome(page: Page, name: string) {
  await page.getByRole("link", { name, exact: true }).click();
  // Its card on home has a heading too, one level down.
  await expect(
    page.getByRole("heading", { level: 1, name, exact: true }),
  ).toBeVisible();
}

/** Scrolls past the first 50 cards, and the next 50, to the 120th. */
async function scrollFarDown(page: Page) {
  for (const position of [50, 100, 120]) {
    await heading(page, term(position)).evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
  }
  await expect(heading(page, term(120))).toBeInViewport();
}

/**
 * Follows a link where the person is. A click by Playwright would first scroll to
 * the link, and on a phone the glossary's links are at its top.
 */
async function followLink(page: Page, name: string) {
  await page.getByRole("link", { name, exact: true }).dispatchEvent("click");
}

/** Where the 120th card's term is in the window. */
async function placeOf120th(page: Page) {
  return (await heading(page, term(120)).boundingBox())?.y;
}

async function expectSamePlace(page: Page, place: number | undefined) {
  await expect(heading(page, term(120))).toBeInViewport();
  await expect.poll(() => placeOf120th(page)).toBeCloseTo(place ?? NaN, 0);
}

const SCREENS = {
  phone: devices["Pixel 7"].viewport,
  wide: devices["Desktop Chrome"].viewport,
};

const EXITS = [
  {
    to: "home",
    link: "Back to your glossaries",
    arrived: (page: Page) => heading(page, "Your glossaries"),
  },
  {
    to: "Settings",
    link: "Settings",
    arrived: (page: Page) => heading(page, "Settings"),
  },
  {
    to: "search",
    link: "Search this glossary",
    arrived: (page: Page) => page.getByRole("searchbox"),
  },
  {
    to: "training",
    link: "Train Long",
    arrived: (page: Page) =>
      page.getByRole("button", { name: "Show translations" }),
  },
];

// Next.js keeps the screen mounted, hidden, once the person has left it.
for (const [screen, viewport] of Object.entries(SCREENS)) {
  test.describe(`on a ${screen} screen`, () => {
    test.use({ viewport });

    for (const { to, link, arrived } of EXITS) {
      test(`Back from ${to} returns to the same card of a glossary`, async ({
        page,
      }) => {
        await openLongGlossary(page);
        await scrollFarDown(page);
        const place = await placeOf120th(page);

        await followLink(page, link);
        await expect(arrived(page)).toBeVisible();
        // The hidden screen has to follow the URL first, for Back to test that.
        await page.waitForTimeout(300);
        await page.goBack();

        await expect(
          page.getByRole("heading", { level: 1, name: "Long", exact: true }),
        ).toBeFocused();
        await expectSamePlace(page, place);
      });
    }

    test("Back and then Forward returns to the same card of a glossary", async ({
      page,
    }) => {
      await openLongGlossary(page);
      await scrollFarDown(page);
      const place = await placeOf120th(page);

      await page.goBack();
      await expect(heading(page, "Your glossaries")).toBeVisible();
      await page.goForward();

      await expectSamePlace(page, place);
    });
  });
}

test("opening a glossary from its card on home starts at its top", async ({
  page,
}) => {
  await openLongGlossary(page);
  await scrollFarDown(page);
  await followLink(page, "Back to your glossaries");

  await openFromHome(page, "Long");

  await expect(heading(page, term(1))).toBeInViewport();
  expect(await scrollTop(page)).toBe(0);
});

test("opening a different glossary never shows the last one's cards", async ({
  page,
}) => {
  await openLongGlossary(page);
  await scrollFarDown(page);
  await followLink(page, "Back to your glossaries");
  await expect(heading(page, "Your glossaries")).toBeVisible();
  // Looks at every frame, as the wrong cards could go by in a moment.
  await page.evaluate(() => {
    const look = () => {
      const isWrong = [...document.querySelectorAll("li")].some(
        (card) => card.checkVisibility() && card.textContent.includes("term "),
      );
      if (isWrong) document.documentElement.dataset.sawLastCards = "";
      requestAnimationFrame(look);
    };
    look();
  });

  await openFromHome(page, "Other");

  await expect(heading(page, "other 10")).toBeInViewport();
  await expect(cards(page)).toHaveCount(50);
  expect(await scrollTop(page)).toBe(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-saw-last-cards");
});

test("entries edited and deleted from search have changed on return", async ({
  page,
}) => {
  await openLongGlossary(page);
  await scrollFarDown(page);
  await followLink(page, "Search this glossary");
  const search = page.getByRole("searchbox");

  await search.fill(term(120));
  await page.getByRole("button", { name: `Edit ${term(120)}` }).click();
  const sheet = page.getByRole("dialog", { name: "Edit entry" });
  await sheet.getByLabel("Note").fill("Changed from search");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(sheet).toBeHidden();
  await search.fill(term(121));
  await page.getByRole("button", { name: `Delete ${term(121)}` }).click();
  await expect(page.getByText("No entries found")).toBeVisible();
  await page.goBack();

  await expect(heading(page, term(120))).toBeInViewport();
  await expect(cards(page).filter({ hasText: term(120) })).toContainText(
    "Changed from search",
  );
  await expect(heading(page, term(122))).toBeVisible();
  await expect(heading(page, term(121))).toHaveCount(0);
  await expect(page.getByRole("main").getByText("199 entries")).toBeVisible();
});

test("a glossary renamed in another tab has its new name on return", async ({
  context,
  page,
}) => {
  await openLongGlossary(page);
  await scrollFarDown(page);
  const url = page.url();
  await followLink(page, "Settings");
  await expect(heading(page, "Settings")).toBeVisible();

  const otherTab = await context.newPage();
  await otherTab.goto(url);
  await otherTab.getByRole("button", { name: "Glossary settings" }).click();
  await otherTab.getByLabel("Name").fill("Renamed");
  await otherTab.getByRole("button", { name: "Save" }).click();
  await expect(heading(otherTab, "Renamed")).toBeVisible();
  await page.goBack();

  await expect(heading(page, "Renamed")).toBeVisible();
  await expect(heading(page, term(120))).toBeInViewport();
});

for (const { link, search } of [
  { link: "without an id", search: "" },
  { link: "with an invalid id", search: "?id=nope" },
]) {
  test(`a link ${link} shows no glossary, also right after one that exists`, async ({
    page,
  }) => {
    const missing = heading(page, "This glossary isn't here");
    await openLongGlossary(page);
    // Next.js follows it as it does a link, without loading the page anew.
    await page.evaluate(
      (url) => window.history.pushState(null, "", url),
      `/glossary${search}`,
    );
    await expect(missing).toBeVisible();
    await expect(heading(page, "Long")).toBeHidden();

    await page.getByRole("link", { name: "Go to your glossaries" }).click();
    await openFromHome(page, "Long");
    await page.goBack();
    await expect(heading(page, "Your glossaries")).toBeVisible();
    await page.goBack();

    await expect(missing).toBeVisible();
    await expect(heading(page, "Long")).toBeHidden();
  });
}
