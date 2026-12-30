import { expect, test, type Page } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

/** Creates a glossary with these entries, and stays on it. */
async function openGlossary(page: Page, terms: string[]) {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  for (const term of terms) {
    await addEntry(page, term, "in English");
    await expect(page.getByRole("heading", { name: term })).toBeVisible();
  }
}

const train = (page: Page) =>
  page.getByRole("link", { name: "Train Trip to Rome" });
const button = (page: Page, name: string) => page.getByRole("button", { name });
/** By role, which leaves out the glossary's cards on the screen before. */
const translations = (page: Page) =>
  page.getByRole("group", { name: "Translations" });

test("a session from the keyboard: focus moves along, up to the retry", async ({
  page,
}) => {
  await openGlossary(page, ["casa", "mela"]);
  await train(page).focus();
  await page.keyboard.press("Enter");

  for (let card = 1; card <= 2; card++) {
    await expect(button(page, "Show translations")).toBeFocused();
    await expect(translations(page)).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(button(page, "I knew it")).toBeFocused();
    await expect(translations(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
  }

  await expect(
    page.getByRole("heading", { name: "You knew 0 of 2" }),
  ).toBeVisible();
  await expect(button(page, "Train missed entries")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Show translations")).toBeFocused();
});

test("a held Enter reveals or answers once, and presses nothing that gets focus", async ({
  page,
}) => {
  await openGlossary(page, ["casa", "mela"]);
  /** A key that is already down repeats, as when the person holds it. */
  const pressAndHold = async (next: string) => {
    await page.keyboard.down("Enter");
    await expect(button(page, next)).toBeFocused();
    // One repeat, as a second could undo what the first one did.
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(button(page, next)).toBeFocused();
  };

  await train(page).focus();
  await pressAndHold("Show translations");
  await expect(translations(page)).toBeHidden();
  await pressAndHold("I knew it");
  await expect(translations(page)).toBeVisible();
  await pressAndHold("Show translations");
  await expect(translations(page)).toBeHidden();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await pressAndHold("Train missed entries");
  await expect(
    page.getByRole("heading", { name: "You knew 1 of 2" }),
  ).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(button(page, "Show translations")).toBeFocused();
});

// Next.js keeps a screen's state after the person leaves it.
test("Train starts a new session, while Back returns to the last one", async ({
  page,
}) => {
  await openGlossary(page, ["casa", "mela"]);
  await train(page).click();
  await button(page, "Show translations").click();
  await button(page, "I didn't").click();
  await page.getByRole("link", { name: "Close training" }).click();
  await expect(train(page)).toBeVisible();

  await page.goBack();
  await expect(button(page, "Show translations")).toBeFocused();
  await button(page, "Show translations").click();
  await page.getByRole("link", { name: "Close training" }).click();
  await expect(train(page)).toBeVisible();
  await page.goBack();
  await expect(button(page, "I knew it")).toBeFocused();
  await button(page, "End session").click();
  const score = (text: string) => page.getByRole("heading", { name: text });
  await expect(score("You knew 0 of 1")).toBeVisible();
  await page.getByRole("link", { name: "Done" }).click();
  await expect(train(page)).toBeVisible();

  await train(page).click();
  await button(page, "End session").click();
  await expect(score("You knew 0 of 0")).toBeVisible();
});

test("Back to the end screen keeps the result, and leaves focus alone", async ({
  page,
}) => {
  await openGlossary(page, ["casa"]);
  await train(page).click();
  await button(page, "Show translations").click();
  await button(page, "I didn't").click();
  const retry = button(page, "Train missed entries");
  await expect(retry).toBeFocused();
  await page.getByRole("link", { name: "Close training" }).click();
  await expect(train(page)).toBeVisible();

  await page.goBack();

  await expect(
    page.getByRole("heading", { name: "You knew 0 of 1" }),
  ).toBeVisible();
  // Effects, which would move it, have run by the second frame.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  await expect(retry).not.toBeFocused();
});

test("closing or going forward to a missed entry's form keeps the session", async ({
  page,
}) => {
  await openGlossary(page, ["casa"]);
  await train(page).click();
  await button(page, "Show translations").click();
  await button(page, "I didn't").click();
  const form = page.getByRole("dialog", { name: "Edit entry" });
  await button(page, "Edit casa").click();
  await expect(form).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(button(page, "Edit casa")).toBeFocused();

  await button(page, "Train missed entries").click();
  await expect(button(page, "Show translations")).toBeVisible();
  await page.goForward();
  await expect(page).not.toHaveURL(/sheet=/);
  await button(page, "Show translations").click();
  await button(page, "I knew it").click();

  await expect(
    page.getByRole("heading", { name: "You knew 1 of 1" }),
  ).toBeVisible();
  await expect(form).toBeHidden();
});

test("the banner is on every screen but training", async ({ page }) => {
  const banner = page.getByText("Experimental playground");
  await openGlossary(page, ["casa"]);
  await expect(banner).toBeVisible();

  await train(page).click();
  await expect(button(page, "Show translations")).toBeVisible();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(button(page, "Show translations")).toBeVisible();
  await expect(banner).toBeHidden();

  await page.getByRole("link", { name: "Close training" }).click();
  await expect(banner).toBeVisible();
});

test("the answers stay in reach below a card taller than the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await openGlossary(page, ["casa"]);
  await button(page, "Edit casa").click();
  await page.getByLabel("Note").fill("A line\n".repeat(60) + "The end");
  await button(page, "Save").click();
  await expect(page.getByText("The end")).toBeAttached();
  await train(page).click();

  await button(page, "Show translations").click();

  // The person reads from the top, though focus is on the button below.
  await expect(button(page, "I knew it")).toBeFocused();
  await expect(button(page, "I knew it")).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("heading", { level: 2, name: "casa" }),
  ).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("each new card starts at its top", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 400 });
  // Both too tall for the screen, as either can come second.
  await openGlossary(page, ["a".repeat(200), "b".repeat(200)]);
  await train(page).click();
  await button(page, "Show translations").click();
  // Only now is the glossary, with its cards, sure to be out of the way.
  const term = page.getByRole("heading", { level: 2 });
  const first = await term.innerText();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await button(page, "I knew it").click();

  await expect(term).not.toHaveText(first);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

for (const { reducedMotion, count } of [
  { reducedMotion: "no-preference", count: 1 },
  { reducedMotion: "reduce", count: 0 },
] as const) {
  test(`the reveal has ${count} animations with reduced motion at ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await openGlossary(page, ["casa"]);
    await train(page).click();
    await button(page, "Show translations").click();

    await expect(translations(page)).toBeVisible();
    const animated = await translations(page).evaluate((group) => {
      let count = 0;
      for (let at = group.parentElement; at; at = at.parentElement) {
        if (getComputedStyle(at).animationName !== "none") count++;
      }
      return count;
    });
    expect(animated).toBe(count);
  });
}
