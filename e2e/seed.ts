import { expect, type Page } from "@playwright/test";

/** An entry with something in every part of its card. */
const CASA = {
  term: "casa",
  translations: ["house", "home"],
  exampleSentences: ["La casa è grande.", "Torno a casa."],
  note: "Also a company, as in casa editrice.",
  tags: ["everyday", "home"],
};

const MELA = {
  term: "mela",
  translations: ["apple"],
  exampleSentences: [],
  note: "",
  tags: [],
};

/** Each named after its tint, for a test to find it by. */
const GLOSSARIES = [
  { name: "coral", entries: [CASA] },
  { name: "green", entries: [MELA] },
  { name: "blue", entries: [MELA] },
  { name: "violet", entries: [MELA] },
  { name: "amber", entries: [MELA] },
  { name: "pink", entries: [] },
].map(({ name, entries }) => ({
  name,
  firstLanguage: "it",
  destinationLanguage: "en",
  tint: name,
  entries,
}));

export const GLOSSARY_NAMES = GLOSSARIES.map(({ name }) => name);

/** Imports a file with one glossary in each tint, and stays on Settings. */
export async function seedGlossaries(page: Page) {
  await page.goto("/settings");
  await chooseFile(page, GLOSSARIES);
  await page.getByRole("button", { name: "Replace everything" }).click();
  await expect(
    page.getByText("Imported 6 glossaries and 5 entries."),
  ).toBeVisible();
}

/** Picks a dictio file to import on Settings, which asks to confirm it. */
export async function chooseFile(page: Page, glossaries: object[]) {
  // The file field is hidden, but only React can hear of its file.
  await expect(page.getByRole("button", { name: "Import" })).toBeVisible();
  await page.locator("input[type=file]").setInputFiles({
    name: "dictio-2026-03-05.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 1, glossaries })),
  });
}
