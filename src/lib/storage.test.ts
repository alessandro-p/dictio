import { expect, test } from "vitest";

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
