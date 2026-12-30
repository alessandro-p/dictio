import { languageName } from "@/lib/languages";
import type { Glossary } from "@/lib/storage";

/** A glossary's languages and entry count, on one line. */
export function GlossarySummary({ glossary }: { glossary: Glossary }) {
  return (
    <>
      <span>{glossaryLanguages(glossary)}</span>
      {" · "}
      <span>{entryCountText(glossary.entryCount)}</span>
    </>
  );
}

/** The glossary's language pair, such as "Italian → English". */
export function glossaryLanguages({
  firstLanguage,
  destinationLanguage,
}: Glossary) {
  return `${languageName(firstLanguage)} → ${languageName(destinationLanguage)}`;
}

export function entryCountText(count: number) {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}
