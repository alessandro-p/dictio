import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

// Only a browser downloads the file, under dictio's Content-Security-Policy.
test("the reminder on home downloads the export, and leaves focus on home", async ({
  page,
}) => {
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "città", "city");
  await expect(page.getByRole("heading", { name: "città" })).toBeVisible();
  await page.getByRole("link", { name: "Back to your glossaries" }).click();
  const reminder = page.getByRole("region", { name: "Back up your data" });
  await reminder.getByRole("button", { name: "Export" }).focus();

  const downloading = page.waitForEvent("download");
  await page.keyboard.press("Enter");
  const download = await downloading;

  const today = await page.evaluate(() => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
  });
  expect(download.suggestedFilename()).toBe(`dictio-${today}.json`);
  const file: unknown = JSON.parse(
    await readFile(await download.path(), "utf8"),
  );
  expect(file).toMatchObject({
    version: 1,
    glossaries: [{ name: "Trip to Rome", entries: [{ term: "città" }] }],
  });
  await expect(reminder).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Your glossaries" }),
  ).toBeFocused();
});
