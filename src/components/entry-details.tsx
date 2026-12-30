import { inLanguage } from "@/lib/languages";
import type { EntryMatches } from "@/lib/search";
import type { Entry, Glossary } from "@/lib/storage";

/**
 * What an entry says about its term: its translations, example sentences and
 * note. Each text is as wide as it needs, so a right-to-left one stays next to
 * the others.
 */
export function EntryDetails({
  entry,
  glossary,
  matches,
}: {
  entry: Entry;
  /** The entry's own glossary, for its languages. */
  glossary: Glossary;
  /** What a search matched, to highlight. */
  matches?: EntryMatches | undefined;
}) {
  return (
    <>
      <EntryPart name="Translations" className="flex flex-col gap-1">
        {entry.translations.map((translation, index) => (
          <p
            key={index}
            {...inLanguage(glossary.destinationLanguage)}
            className="w-fit text-base wrap-anywhere text-muted-foreground first:font-semibold first:text-card-foreground"
          >
            {translation}
          </p>
        ))}
      </EntryPart>
      {entry.exampleSentences.length > 0 && (
        <EntryPart name="Example sentences" className="flex flex-col gap-1">
          {entry.exampleSentences.map((sentence, index) => (
            <p
              key={index}
              {...inLanguage(glossary.firstLanguage)}
              className="w-fit wrap-anywhere whitespace-pre-line italic"
            >
              <Highlight isOn={matches?.exampleSentences[index]}>
                {sentence}
              </Highlight>
            </p>
          ))}
        </EntryPart>
      )}
      {entry.note && (
        <EntryPart name="Note">
          <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">
            <Highlight isOn={matches?.note}>{entry.note}</Highlight>
          </p>
        </EntryPart>
      )}
    </>
  );
}

/** Has a text stand out as what a search matched. */
function Highlight({
  isOn = false,
  children,
}: {
  isOn?: boolean | undefined;
  children: string;
}) {
  if (!isOn) return children;
  return (
    <mark className="rounded-sm bg-accent box-decoration-clone px-1 py-0.5 text-accent-foreground">
      {children}
    </mark>
  );
}

/** Looks tell the parts of an entry apart, and this name does on a screen reader. */
export function EntryPart({
  name,
  ...props
}: { name: string } & React.ComponentProps<"div">) {
  return <div role="group" aria-label={name} {...props} />;
}
