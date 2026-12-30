import type { Entry } from "@/lib/storage";

/** The entries that have every word of a query in some text, best match first. */
export function searchEntries(
  /** In `compareEntries` order, which entries that match equally well keep. */
  entries: Entry[],
  query: string,
): Entry[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const matches = entries.flatMap((entry) => {
    const fields = searchableFields(entry);
    const ranks = words.map((word) =>
      fields.findIndex((field) => field.includes(word)),
    );
    return ranks.includes(-1) ? [] : [{ entry, rank: Math.min(...ranks) }];
  });
  return matches.sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);
}

/**
 * Kept, because every keystroke goes through every entry. A live query reads
 * new objects after each change, so none of these is ever out of date.
 */
const fieldsByEntry = new WeakMap<Entry, string[]>();

/** The best field to match comes first. */
function searchableFields(entry: Entry) {
  let fields = fieldsByEntry.get(entry);
  if (!fields) {
    // Words have no space in them, so none matches across a line break.
    fields = [
      entry.term,
      entry.translations.join("\n"),
      entry.tags.join("\n"),
      entry.note,
      entry.exampleSentences.join("\n"),
    ].map(normalise);
    fieldsByEntry.set(entry, fields);
  }
  return fields;
}

/**
 * What texts that differ only in case or accents have in common. In capitals,
 * because small letters can differ where capitals don't: σ and ς, ß and ss.
 */
function normalise(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}
