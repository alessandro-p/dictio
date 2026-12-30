import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { inLanguage } from "@/lib/languages";
import type { Entry, Glossary } from "@/lib/storage";

/**
 * Everything about an entry, wherever entries are listed. Each text is as wide
 * as it needs, so a right-to-left term stays next to its translations.
 */
export function EntryCard({
  entry,
  glossary,
}: {
  entry: Entry;
  /** The entry's own glossary, for its languages. */
  glossary: Glossary;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2
            {...inLanguage(glossary.firstLanguage)}
            className="w-fit text-lg wrap-anywhere"
          >
            {entry.term}
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {entry.translations.map((translation) => (
          <p
            key={translation}
            {...inLanguage(glossary.destinationLanguage)}
            className="w-fit text-base wrap-anywhere"
          >
            {translation}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
