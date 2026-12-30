"use client";

import { EntryForm } from "@/components/entry-form";
import { FormSheet } from "@/components/form-sheet";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useEditedEntryId } from "@/lib/sheet-url";
import { useEntry, type Entry, type Glossary } from "@/lib/storage";

/** The edit form of the entry the URL asks for, or a notice that it's missing. */
export function EditEntry({
  entries,
  findGlossary,
  findOpener,
}: {
  /** The entries this screen has read, whose forms open without a wait. */
  entries: Entry[];
  /** Finds nothing for an entry that can't be edited on this screen. */
  findGlossary: (entry: Entry) => Glossary | undefined;
  /** Finds what gets focus once the form of the entry with this id closes. */
  findOpener: (entryId: string) => HTMLElement | null;
}) {
  const entryId = useEditedEntryId();
  // Read by itself too, because the filters of a search can leave it out, even
  // from one moment to the next when a save changes it.
  const read = useEntry(entryId ?? undefined);
  if (entryId === undefined) return null;

  const entry =
    read === undefined ? entries.find(({ id }) => id === entryId) : read;
  // On its way, unless the URL has no id to read.
  if (!entry && read === undefined && entryId !== null) return null;

  const glossary = entry && findGlossary(entry);
  if (!glossary) {
    return (
      <Alert className="mt-4">
        <AlertTitle>This entry isn&apos;t here</AlertTitle>
      </Alert>
    );
  }
  return (
    <FormSheet
      // One entry's form can lead to another's, which starts afresh.
      key={entry.id}
      name="edit"
      title="Edit entry"
      opener={() => findOpener(entry.id)}
    >
      <EntryForm sheet="edit" glossary={glossary} entry={entry} />
    </FormSheet>
  );
}
