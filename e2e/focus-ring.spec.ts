import { expect, test, type Locator, type Page } from "@playwright/test";

import { openNewEntryFromHome } from "./new-entry";
import { seedGlossaries } from "./seed";

/** How far around a button to look: past its ring, but short of a neighbour. */
const MARGIN = 7;
/** How far into a button to look: past its border, but short of its text. */
const INSET = 4;

/**
 * The colours painted from outside each side of a button to just inside it, as
 * the person sees them: a ring that something cuts off is not there. Leaves out
 * the odd pixel where one colour blends into the next.
 */
async function coloursAcrossEdges(page: Page, button: Locator) {
  const box = await button.boundingBox();
  if (!box) throw new Error("The button isn't on the screen");
  const left = Math.round(box.x);
  const top = Math.round(box.y);
  const width = Math.round(box.x + box.width) - left;
  const height = Math.round(box.y + box.height) - top;
  const screenshot = await page.screenshot({
    animations: "disabled",
    clip: {
      x: left - MARGIN,
      y: top - MARGIN,
      width: width + 2 * MARGIN,
      height: height + 2 * MARGIN,
    },
  });

  return page.evaluate(
    async ({ base64, depth }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes]));
      const { width, height } = image;
      const context = new OffscreenCanvas(width, height).getContext("2d");
      if (!context) throw new Error("No canvas to read the screenshot with");
      context.drawImage(image, 0, 0);

      const middleX = Math.floor(width / 2);
      const middleY = Math.floor(height / 2);
      const across = (pixelAt: (step: number) => [x: number, y: number]) => {
        const runs: { colour: string; length: number }[] = [];
        for (let step = 0; step < depth; step++) {
          const { data } = context.getImageData(...pixelAt(step), 1, 1);
          const colour = data.join(" ");
          const last = runs.at(-1);
          if (last?.colour === colour) last.length++;
          else runs.push({ colour, length: 1 });
        }
        return runs
          .filter(({ length }) => length > 1)
          .map(({ colour }) => colour);
      };
      return {
        left: across((step) => [step, middleY]),
        right: across((step) => [width - 1 - step, middleY]),
        top: across((step) => [middleX, step]),
        bottom: across((step) => [middleX, height - 1 - step]),
      };
    },
    { base64: screenshot.toString("base64"), depth: MARGIN + INSET },
  );
}

async function tabTo(page: Page, button: Locator) {
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0] });
}

/**
 * Tabs to a violet button that doesn't have focus yet, once `prepare` has set
 * where from.
 */
async function expectRingWithGap(
  page: Page,
  button: Locator,
  prepare?: () => Promise<void>,
) {
  await expect(button).toBeVisible();
  await expect(button).not.toBeFocused();
  await button.scrollIntoViewIfNeeded();
  const unfocused = await coloursAcrossEdges(page, button);
  const plain = unfocused.left;
  expect(plain).toHaveLength(2);
  expect(unfocused).toEqual({
    left: plain,
    right: plain,
    top: plain,
    bottom: plain,
  });

  await prepare?.();
  await tabTo(page, button);

  const [surface, fill] = plain;
  const ringed = [surface, expect.any(String), surface, fill];
  expect(await coloursAcrossEdges(page, button)).toEqual({
    left: ringed,
    right: ringed,
    top: ringed,
    bottom: ringed,
  });
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`in the ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    test("a gap parts a violet button from its focus ring on the page, on a card and in a sheet", async ({
      page,
    }) => {
      await seedGlossaries(page);
      await page.goto("/");
      await expectRingWithGap(
        page,
        page.getByRole("button", { name: "Export" }),
      );
      await expectRingWithGap(
        page,
        page.getByRole("button", { name: "New entry" }),
      );
      await expectRingWithGap(
        page,
        page.getByRole("link", { name: "Train coral" }),
      );

      const sheet = await openNewEntryFromHome(page);
      await expectRingWithGap(
        page,
        sheet.getByRole("button", { name: "Save" }),
      );
    });

    test("the edge of a sheet doesn't cut off the ring of a button that was half in view", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 400, height: 500 });
      await seedGlossaries(page);
      await page.goto("/");
      const sheet = await openNewEntryFromHome(page);
      const save = sheet.getByRole("button", { name: "Save" });

      await expectRingWithGap(page, save, async () => {
        const before = sheet.getByRole("button", { name: "Add tag" });
        await before.focus();
        await before.hover();
        await page.mouse.wheel(0, -40);
        await expect(save).not.toBeInViewport({ ratio: 0.9 });
        await expect(save).toBeInViewport();
      });
    });
  });
}
