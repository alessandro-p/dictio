"use client";

import { EntryForm } from "@/components/entry-form";
import { FormSheet } from "@/components/form-sheet";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { useEditedEntryId } from "@/lib/sheet-url";
import type { Entry, Glossary } from "@/lib/storage";

/** The edit form of the entry the URL asks for, or a notice that it's missing. */
export function EditEntry({
  entries,
  findGlossary,
  findOpener,
}: {
  /** Every entry that can be edited on this screen. */
  entries: Entry[];
  findGlossary: (entry: Entry) => Glossary | undefined;
  /** Finds what gets focus once the form of the entry with this id closes. */
  findOpener: (entryId: string) => HTMLElement | null;
}) {
  const entryId = useEditedEntryId();
  if (entryId === undefined) return null;

  const entry = entries.find(({ id }) => id === entryId);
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
