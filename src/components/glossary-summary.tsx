import { languageName } from "@/lib/languages";
import type { Glossary } from "@/lib/storage";

/** A glossary's languages and entry count, on one line. */
export function GlossarySummary({ glossary }: { glossary: Glossary }) {
  const { firstLanguage, destinationLanguage, entryCount } = glossary;
  return (
    <>
      <span>
        {languageName(firstLanguage)} → {languageName(destinationLanguage)}
      </span>
      {" · "}
      <span>
        {entryCount} {entryCount === 1 ? "entry" : "entries"}
      </span>
    </>
  );
}
