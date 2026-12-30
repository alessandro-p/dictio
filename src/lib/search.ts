import type { Entry } from "@/lib/storage";

/**
 * Which of an entry's texts have a word of the query, those of a list by their
 * position. The term and translations are left out, as they lead the card.
 */
export type EntryMatches = {
  tags: boolean[];
  note: boolean;
  exampleSentences: boolean[];
};

const NO_MATCHES: EntryMatches = {
  tags: [],
  note: false,
  exampleSentences: [],
};

/**
 * The entries that have every word of a query in some text, best match first,
 * with what matched in each. A blank query leaves them all, as they were.
 */
export function searchEntries(
  /** In `compareEntries` order, which entries that match equally well keep. */
  entries: Entry[],
  query: string,
): ReadonlyMap<Entry, EntryMatches> {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return new Map(entries.map((entry) => [entry, NO_MATCHES]));
  }

  const hasAnyWord = (text: string) =>
    words.some((word) => text.includes(word));
  const matches = entries.flatMap((entry) => {
    const texts = normalisedTexts(entry);
    // The best field to match comes first.
    const fields = [
      texts.term,
      texts.translations,
      texts.tags,
      texts.note,
      texts.exampleSentences,
    ];
    const ranks = words.map((word) =>
      fields.findIndex((field) => field.some((text) => text.includes(word))),
    );
    if (ranks.includes(-1)) return [];
    return [
      {
        entry,
        rank: Math.min(...ranks),
        matches: {
          tags: texts.tags.map(hasAnyWord),
          note: texts.note.some(hasAnyWord),
          exampleSentences: texts.exampleSentences.map(hasAnyWord),
        },
      },
    ];
  });
  return new Map(
    matches
      .sort((a, b) => a.rank - b.rank)
      .map(({ entry, matches }) => [entry, matches]),
  );
}

/**
 * Kept, because every keystroke goes through every entry. A live query reads
 * new objects after each change, so none of these is ever out of date.
 */
const textsByEntry = new WeakMap<
  Entry,
  ReturnType<typeof readNormalisedTexts>
>();

function normalisedTexts(entry: Entry) {
  let texts = textsByEntry.get(entry);
  if (!texts) {
    texts = readNormalisedTexts(entry);
    textsByEntry.set(entry, texts);
  }
  return texts;
}

function readNormalisedTexts(entry: Entry) {
  return {
    term: [normalise(entry.term)],
    translations: entry.translations.map(normalise),
    tags: entry.tags.map(normalise),
    note: [normalise(entry.note)],
    exampleSentences: entry.exampleSentences.map(normalise),
  };
}

/**
 * What texts that differ only in case or accents have in common. In capitals,
 * because small letters can differ where capitals don't: σ and ς, ß and ss.
 */
function normalise(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}
