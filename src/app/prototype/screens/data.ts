// PROTOTYPE (throwaway): in-memory sample data for the screens prototype.

export type Glossary = { id: string; name: string; from: string; to: string };

export type Entry = {
  id: string;
  glossaryId: string;
  term: string;
  translations: string[];
  examples: string[];
  note: string;
  tags: string[];
};

export type Data = { glossaries: Glossary[]; entries: Entry[] };

export type Screen =
  | { name: "glossaries" }
  | { name: "glossary"; id: string }
  | { name: "entry"; id: string }
  | { name: "entry-form"; glossaryId: string; entryId?: string }
  | { name: "glossary-form"; id?: string }
  | { name: "train"; glossaryId: string; only?: string[] }
  | { name: "search" }
  | { name: "data" }
  | { name: "missing" };

export const DEAD_ID = "9b1f0c3e-5d2a-4c8e-a1f7-3e6d2b4c8a90";

export function screenUrl(screen: Screen): string {
  switch (screen.name) {
    case "glossaries":
      return "/";
    case "glossary":
      return `/glossary?id=${screen.id}`;
    case "entry":
      return `/entry?id=${screen.id}`;
    case "entry-form":
      return screen.entryId
        ? `/entry/edit?id=${screen.entryId}`
        : `/entry/new?glossary=${screen.glossaryId}`;
    case "glossary-form":
      return screen.id ? `/glossary/edit?id=${screen.id}` : "/glossary/new";
    case "train":
      return `/train?id=${screen.glossaryId}`;
    case "search":
      return "/search";
    case "data":
      return "/data";
    case "missing":
      return `/glossary?id=${DEAD_ID}`;
  }
}

const g = (id: string, name: string, from: string, to: string): Glossary => ({
  id,
  name,
  from,
  to,
});

let seq = 0;
const e = (
  glossaryId: string,
  term: string,
  translations: string[],
  extra: Partial<Pick<Entry, "examples" | "note" | "tags">> = {},
): Entry => ({
  id: `e${++seq}-7c2a`,
  glossaryId,
  term,
  translations,
  examples: extra.examples ?? [],
  note: extra.note ?? "",
  tags: extra.tags ?? [],
});

export const SAMPLE: Data = {
  glossaries: [
    g("3f9a-spanish", "Spanish verbs", "Spanish", "English"),
    g("8c1d-german", "German kitchen", "German", "English"),
    g("b72e-japanese", "Japanese travel", "Japanese", "English"),
  ],
  entries: [
    e(
      "3f9a-spanish",
      "aprovechar",
      ["to take advantage of", "to make the most of"],
      {
        examples: ["Hay que aprovechar el buen tiempo."],
        tags: ["B2"],
      },
    ),
    e("3f9a-spanish", "echar de menos", ["to miss"], {
      examples: ["Te echo de menos."],
      note: "Spain. In Latin America: extrañar.",
      tags: ["idiom", "B1"],
    }),
    e("3f9a-spanish", "madrugar", ["to get up early"], { tags: ["B1"] }),
    e("3f9a-spanish", "quedar", ["to remain", "to meet up", "to suit"], {
      examples: ["¿Quedamos a las ocho?", "Te queda bien."],
      note: "Many senses; check context.",
      tags: ["B1"],
    }),
    e("3f9a-spanish", "soler", ["to usually do"], {
      examples: ["Suelo correr por la mañana."],
      tags: ["B1"],
    }),
    e("8c1d-german", "der Schneebesen", ["whisk"], { tags: ["tools"] }),
    e("8c1d-german", "abschmecken", ["to season to taste"], {
      examples: ["Mit Salz und Pfeffer abschmecken."],
      tags: ["verbs"],
    }),
    e("8c1d-german", "die Pfanne", ["pan", "frying pan"], { tags: ["tools"] }),
    e("8c1d-german", "Feierabend", ["end of the working day"], {
      note: "No exact English equivalent.",
      tags: ["idiom"],
    }),
  ],
};

export const EMPTY: Data = { glossaries: [], entries: [] };

export function byName<T extends { name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}

export function entriesOf(data: Data, glossaryId: string): Entry[] {
  return data.entries
    .filter((x) => x.glossaryId === glossaryId)
    .sort((a, b) => a.term.localeCompare(b.term));
}

export function allTags(data: Data): string[] {
  return [...new Set(data.entries.flatMap((x) => x.tags))].sort();
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export type Hit = { entry: Entry; field: string; match?: string | undefined };

export function search(
  data: Data,
  query: string,
  filters: { glossaryId?: string | undefined; tag?: string | undefined },
): Hit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0 && !filters.glossaryId && !filters.tag) return [];
  const hits: (Hit & { rank: number })[] = [];
  for (const entry of data.entries) {
    if (filters.glossaryId && entry.glossaryId !== filters.glossaryId) continue;
    if (filters.tag && !entry.tags.includes(filters.tag)) continue;
    const fields: [string, string[]][] = [
      ["term", [entry.term]],
      ["translation", entry.translations],
      ["tag", entry.tags],
      ["note", entry.note ? [entry.note] : []],
      ["example", entry.examples],
    ];
    const all = fold(fields.flatMap(([, v]) => v).join(" "));
    if (!words.every((w) => all.includes(w))) continue;
    let rank = 0;
    let field = "term";
    let match: string | undefined;
    for (const [i, [name, values]] of fields.entries()) {
      const found = values.find((v) => words.some((w) => fold(v).includes(w)));
      if (found) {
        rank = i;
        field = name;
        match = found;
        break;
      }
    }
    hits.push({ entry, field, match, rank });
  }
  return hits.sort(
    (a, b) => a.rank - b.rank || a.entry.term.localeCompare(b.entry.term),
  );
}

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a === undefined || b === undefined) continue;
    out[i] = b;
    out[j] = a;
  }
  return out;
}

export const LANGUAGES = [
  "English",
  "French",
  "German",
  "Italian",
  "Japanese",
  "Portuguese",
  "Spanish",
];
