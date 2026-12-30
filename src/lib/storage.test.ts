import { expect, test } from "vitest";

// Only what no screen can do: a form always sends an object of fields.
test.each([{ values: undefined }, { values: "Trip to Rome" }])(
  "values that aren't a form's fail to save, rather than name no field: $values",
  async ({ values }) => {
    const { createGlossary, saveEntry } = await import("@/lib/storage");

    const failure = { ok: false, error: "storage-failed" };
    expect(await createGlossary(values)).toEqual(failure);
    expect(await saveEntry("any glossary", values)).toEqual(failure);
  },
);
