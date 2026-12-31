import { afterEach, expect, test, vi } from "vitest";

import type { EntryData, Migration } from "@/lib/migrations";
import { dictioFile, fileGlossary } from "@/test/import";
import { createStores, seedDatabase } from "@/test/seed-database";

// Only what no screen can do: a form always sends an object of fields.
test.each([{ values: undefined }, { values: "Trip to Rome" }])(
  "values that aren't a form's fail to save, rather than name no field: $values",
  async ({ values }) => {
    const { createGlossary, saveEntry } = await import("@/lib/storage");

    const failure = { ok: false, error: "storage-failed" };
    expect(await createGlossary(values)).toEqual(failure);
    expect(await saveEntry(values)).toEqual(failure);
  },
);

// The form stops at 10 of each.
test.each(["translations", "exampleSentences", "tags"])(
  "an entry with more than 10 %s is refused",
  async (list) => {
    const { saveEntry } = await import("@/lib/storage");
    const eleven = Array.from({ length: 11 }, (_, index) => `text ${index}`);

    const result = await saveEntry({
      glossaryId: "any glossary",
      term: "casa",
      translations: ["house"],
      exampleSentences: [],
      note: "",
      tags: [],
      [list]: eleven,
    });

    expect(result).toMatchObject({
      ok: false,
      error: "invalid",
      fields: { [list]: [expect.stringMatching(/^Use 10 .* or fewer\.$/)] },
    });
  },
);

/** Has dictio start with these migrations of its data, as a later release. */
async function startWithMigrations(migrations: Migration[]) {
  vi.resetModules();
  vi.doMock("@/lib/migrations", () => ({ MIGRATIONS: migrations }));
  return import("@/lib/storage");
}

afterEach(() => vi.doUnmock("@/lib/migrations"));

/** Changes each entry, keeping whatever else it has. */
function changeEntries(change: (entry: EntryData) => object): Migration {
  return (glossaries) =>
    glossaries.map((glossary) => ({
      ...glossary,
      entries: glossary.entries.map((entry) => ({
        ...entry,
        ...change(entry),
      })),
    }));
}

// The second one needs what the first one makes.
const twoMigrations = [
  changeEntries(({ translation }) => ({ translations: [translation] })),
  changeEntries(({ term, translations }) => ({
    term: `the ${term}`,
    note: `Translations: ${(translations as string[]).join()}`,
  })),
];

const rome = {
  name: "Trip to Rome",
  firstLanguage: "it",
  destinationLanguage: "en",
  tint: "coral",
};
const versionOneEntry = {
  term: "Casa",
  translation: "house",
  exampleSentences: [],
  note: "",
  tags: [],
};
const versionThreeEntry = {
  term: "the Casa",
  translations: ["house"],
  exampleSentences: [],
  note: "Translations: house",
  tags: [],
};

/** Everything stored, as a file would have it. */
async function exportedFile(storage: typeof import("@/lib/storage")) {
  const built = await storage.buildExport();
  if (!built.ok) throw new Error(built.error);
  return JSON.parse(built.text) as unknown;
}

test.each([
  { version: 1, entry: versionOneEntry },
  { version: 2, entry: { ...versionOneEntry, translations: ["house"] } },
  { version: 3, entry: versionThreeEntry },
])(
  "a file of data version $version goes through the migrations it hasn't had",
  async ({ version, entry }) => {
    const storage = await startWithMigrations(twoMigrations);

    const file = storage.parseFile(
      JSON.stringify({ version, glossaries: [{ ...rome, entries: [entry] }] }),
    );

    expect(file).toEqual({
      ok: true,
      glossaries: [{ ...rome, entries: [versionThreeEntry] }],
    });
  },
);

/** The database of a person who has used data version 1. */
function seedVersionOne() {
  return seedDatabase(10, (database) => {
    const { glossaries, entries } = createStores(database);
    glossaries.add({ ...rome, id: "rome", nameKey: "trip to rome" });
    glossaries.add({ ...rome, id: "empty", name: "Empty", nameKey: "empty" });
    entries.add({
      ...versionOneEntry,
      id: "casa",
      glossaryId: "rome",
      termKey: "casa",
    });
  });
}

test("stored data goes through the same migrations, and keeps its ids and rules", async () => {
  await seedVersionOne();

  const storage = await startWithMigrations(twoMigrations);

  expect(await exportedFile(storage)).toEqual({
    version: 3,
    glossaries: [
      { ...rome, name: "Empty", entries: [] },
      { ...rome, entries: [versionThreeEntry] },
    ],
  });
  expect(
    await storage.saveEntry({
      ...versionThreeEntry,
      term: "THE CASA",
      glossaryId: "rome",
    }),
  ).toEqual({
    ok: false,
    error: "duplicate-term",
    glossaryId: "rome",
    existingEntryId: "casa",
  });
});

test("a migration that fails leaves the stored data as it was", async () => {
  await seedVersionOne();
  const [first] = twoMigrations;
  const failing = await startWithMigrations([
    first ?? ((glossaries) => glossaries),
    () => {
      throw new Error("A mistake in the migration");
    },
  ]);
  expect(await failing.buildExport()).toEqual({
    ok: false,
    error: "storage-failed",
  });

  const mended = await startWithMigrations(twoMigrations);

  expect(await exportedFile(mended)).toMatchObject({
    glossaries: [{ entries: [] }, { entries: [versionThreeEntry] }],
  });
});

test("an old file that a migration can't handle is refused", async () => {
  const storage = await startWithMigrations(twoMigrations);
  const parse = (glossaries: unknown[]) =>
    storage.parseFile(JSON.stringify({ version: 2, glossaries }));

  const invalid = { ok: false, error: "invalid" };
  // No translations yet, which the second one needs.
  expect(parse([{ ...rome, entries: [versionOneEntry] }])).toEqual(invalid);
  // No entries, which every migration can count on.
  expect(parse([rome])).toEqual(invalid);
});

test.each([
  { problem: "no text", text: "" },
  { problem: "only a value", text: "null" },
  { problem: "a list", text: "[]" },
  { problem: "no version", text: JSON.stringify({ glossaries: [] }) },
  { problem: "a text as its version", text: dictioFile([], "1") },
  { problem: "half a version", text: dictioFile([], 1.5) },
  { problem: "a version before the first", text: dictioFile([], 0) },
  { problem: "no glossaries", text: JSON.stringify({ version: 1 }) },
])("a file with $problem isn't a dictio file", async ({ text }) => {
  const { parseFile } = await import("@/lib/storage");

  expect(parseFile(text)).toEqual({ ok: false, error: "not-dictio" });
});

test("a file from a newer dictio is told apart, whatever its glossaries are like", async () => {
  const { parseFile } = await import("@/lib/storage");

  expect(parseFile(dictioFile([{ title: "Rome" }], 2))).toEqual({
    ok: false,
    error: "newer",
  });
});

const eleven = Array.from({ length: 11 }, (_, index) => `text ${index}`);
const casa = { term: "casa" };

test.each([
  { problem: "no name", glossary: { name: " " } },
  { problem: "a too long name", glossary: { name: "a".repeat(81) } },
  { problem: "no first language", glossary: { firstLanguage: undefined } },
  {
    problem: "an unknown destination language",
    glossary: { destinationLanguage: "en-GB" },
  },
  { problem: "one language twice", glossary: { destinationLanguage: "it" } },
  { problem: "an unknown colour", glossary: { tint: "teal" } },
  { problem: "an entry without a term", entry: { term: " " } },
  { problem: "no translations", entry: { ...casa, translations: [""] } },
  { problem: "11 translations", entry: { ...casa, translations: eleven } },
  {
    problem: "a too long translation",
    entry: { ...casa, translations: ["a".repeat(201)] },
  },
  {
    problem: "a too long example sentence",
    entry: { ...casa, exampleSentences: ["a".repeat(501)] },
  },
  {
    problem: "11 example sentences",
    entry: { ...casa, exampleSentences: eleven },
  },
  { problem: "a too long note", entry: { ...casa, note: "a".repeat(2001) } },
  { problem: "no note", entry: { ...casa, note: undefined } },
  { problem: "11 tags", entry: { ...casa, tags: eleven } },
  { problem: "a too long tag", entry: { ...casa, tags: ["a".repeat(41)] } },
  { problem: "a tag with a comma", entry: { ...casa, tags: ["a, b"] } },
])(
  "a file with $problem is refused whole",
  async ({ glossary = {}, entry = casa }) => {
    const { parseFile } = await import("@/lib/storage");
    const valid = fileGlossary({ name: "Verbs", entries: [casa] });
    expect(parseFile(dictioFile([valid]))).toMatchObject({ ok: true });

    const text = dictioFile([
      valid,
      fileGlossary({ entries: [entry], ...glossary }),
    ]);

    expect(parseFile(text)).toEqual({ ok: false, error: "invalid" });
  },
);

test("a file can't have two glossaries by one name, but one term in both of two", async () => {
  const { parseFile } = await import("@/lib/storage");
  const glossaries = (names: string[]) =>
    dictioFile(names.map((name) => fileGlossary({ name, entries: [casa] })));

  expect(parseFile(glossaries(["Rome", " ROME"]))).toEqual({
    ok: false,
    error: "invalid",
  });
  expect(parseFile(glossaries(["Rome", "Milan"]))).toMatchObject({ ok: true });
});
