import type { EntryValues } from "@/test/entry-form";

/** A glossary with these entries, saved on an earlier visit. Returns its id. */
export async function saveGlossary(
  entries: (EntryValues & { term: string })[],
  name = "Trip to Rome",
) {
  // Imported here for the storage module of the current test.
  const { createGlossary, saveEntry } = await import("@/lib/storage");
  const created = await createGlossary({
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  for (const values of entries) {
    const saved = await saveEntry({
      glossaryId: created.id,
      translations: ["translation"],
      exampleSentences: [],
      note: "",
      tags: [],
      ...values,
    });
    if (!saved.ok) throw new Error(saved.error);
  }
  return created.id;
}
