import { AxeBuilder } from "@axe-core/playwright";
import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";

import { openNewEntry, openNewEntryFromHome } from "./new-entry";
import { GLOSSARY_NAMES, seedGlossaries } from "./seed";

test.use(devices["Pixel 7"]);

/** What fades in or changes colour has its own colours only at the end. */
async function waitForAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().map((animation) => animation.finished),
    ),
  );
}

/** Fails with axe's own explanation of each accessibility violation. */
async function expectNoAxeViolations(
  page: Page,
  { exceptRules = [] }: { exceptRules?: string[] } = {},
) {
  await waitForAnimations(page);
  const { violations } = await new AxeBuilder({ page })
    .disableRules(exceptRules)
    .analyze();
  expect(
    violations.map(({ id, help, nodes }) => ({
      id,
      help,
      nodes: nodes.map(({ html, failureSummary }) => ({
        html,
        failureSummary,
      })),
    })),
  ).toEqual([]);
}

/** How a field shows its state, as the browser works it out from all classes. */
async function look(page: Page, field: Locator) {
  await waitForAnimations(page);
  return field.evaluate((element) => {
    // Not the outline's width or colour, which change also when there is none.
    const { borderColor, boxShadow, outlineStyle } = getComputedStyle(element);
    return { borderColor, boxShadow, outlineStyle };
  });
}

/** Tabs through these invalid fields. The first one has focus already. */
async function expectFocusShows(page: Page, fields: Locator[]) {
  for (const field of fields) {
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    const focused = await look(page, field);

    await page.keyboard.press("Tab");

    await expect(field).not.toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    expect(await look(page, field)).not.toEqual(focused);
  }
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`in the ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    test("axe passes on the screens without anything saved", async ({
      page,
    }) => {
      for (const { path, title } of [
        { path: "/", title: "Welcome to dictio" },
        { path: "/glossary", title: "This glossary isn't here" },
        { path: "/train", title: "This glossary isn't here" },
        { path: "/no-such-page", title: "This page isn't here" },
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: title })).toBeVisible();
        await expectNoAxeViolations(page);
      }
    });

    test("axe passes on home with every tint, and on its New entry sheet", async ({
      page,
    }) => {
      await seedGlossaries(page);
      await page.goto("/");
      const cards = page.getByRole("main").getByRole("listitem");
      await expect(cards).toHaveCount(GLOSSARY_NAMES.length);
      const colours = await cards.evaluateAll((items) =>
        items.map(
          ({ firstElementChild: card }) =>
            card && getComputedStyle(card).backgroundColor,
        ),
      );
      expect(new Set(colours).size).toBe(GLOSSARY_NAMES.length);
      await expectNoAxeViolations(page);

      await expect(await openNewEntryFromHome(page)).toBeVisible();
      await expectNoAxeViolations(page);
    });

    test("axe passes on a glossary, and on its entry sheet", async ({
      page,
    }) => {
      await seedGlossaries(page);
      await page.goto("/");
      await page.getByRole("link", { name: "coral", exact: true }).click();
      const edit = page.getByRole("button", { name: "Edit casa" });
      await expect(edit).toBeVisible();
      await expectNoAxeViolations(page);

      await edit.click();
      await expect(
        page.getByRole("dialog", { name: "Edit entry" }),
      ).toBeVisible();
      await expectNoAxeViolations(page);
    });

    test("axe passes on each step of training", async ({ page }) => {
      await seedGlossaries(page);
      await page.goto("/");
      await page.getByRole("link", { name: "Train coral" }).click();
      const reveal = page.getByRole("button", { name: "Show translations" });
      await expect(reveal).toBeVisible();
      await expectNoAxeViolations(page);

      await reveal.click();
      const missed = page.getByRole("button", { name: "I didn't" });
      await expect(missed).toBeVisible();
      await expectNoAxeViolations(page);

      await missed.click();
      await expect(
        page.getByRole("heading", { name: "You knew 0 of 1" }),
      ).toBeVisible();
      await expectNoAxeViolations(page);
    });

    test("axe passes on search, its results and its open pickers", async ({
      page,
    }) => {
      await seedGlossaries(page);
      await page.goto("/search");
      await expect(page.getByRole("combobox", { name: "Tag" })).toBeVisible();
      await expectNoAxeViolations(page);

      // Highlights a tag, which is one of the filter's options too.
      await page.getByRole("searchbox").fill("everyday");
      await expect(
        page.getByRole("button", { name: "Edit casa" }),
      ).toBeVisible();
      await expectNoAxeViolations(page);

      for (const { picker, option } of [
        { picker: "Glossary", option: "coral" },
        { picker: "Tag", option: "everyday" },
      ]) {
        await page.getByRole("combobox", { name: picker }).click();
        await expect(page.getByRole("option", { name: option })).toBeVisible();
        await expectNoAxeViolations(page, {
          // While the list is open, Base UI puts aria-hidden on everything but
          // the field and the list, as a dialog does, and has no way to turn
          // that off. So axe finds buttons that are hidden but can get focus,
          // and no <h1>. Neither does harm: focus stays in the field, and Tab
          // closes the list, which brings the page back, before focus moves.
          // e2e/search.spec.ts tests that.
          exceptRules: ["aria-hidden-focus", "page-has-heading-one"],
        });
        await page.getByRole("option", { name: option }).click();
        await expect(page.getByRole("listbox")).toBeHidden();
      }
      // With both filters chosen, and the page back.
      await expectNoAxeViolations(page);
    });

    test("axe passes on Settings", async ({ page }) => {
      await seedGlossaries(page);
      await expect(page.getByRole("radiogroup")).toBeVisible();
      await expectNoAxeViolations(page);
    });

    test("an invalid field shows that it has keyboard focus", async ({
      page,
    }) => {
      await seedGlossaries(page);
      await page.goto("/");
      await page.getByRole("link", { name: "pink", exact: true }).click();
      const newEntry = await openNewEntry(page);
      await newEntry.getByLabel("Term", { exact: true }).fill("casa");
      await newEntry.getByLabel("Translation 1", { exact: true }).fill("house");
      await newEntry
        .getByRole("button", { name: "Add example sentence" })
        .click();
      const sentence = newEntry.getByLabel("Example sentence 1", {
        exact: true,
      });
      await sentence.fill("a".repeat(501));
      await newEntry.getByRole("button", { name: "Save" }).press("Enter");
      await expectFocusShows(page, [sentence]);

      await page.goto("/?sheet=new-glossary");
      const newGlossary = page.getByRole("dialog", { name: "New glossary" });
      const name = newGlossary.getByLabel("Name");
      await name.press("Enter");
      await expectFocusShows(page, [
        name,
        newGlossary.getByLabel("First language"),
        newGlossary.getByLabel("Destination language"),
      ]);
    });
  });
}
