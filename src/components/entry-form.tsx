"use client";

import Link from "next/link";
import { useState } from "react";

import { FormField, SaveFailedError } from "@/components/form-field";
import { ListField } from "@/components/list-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { inLanguage } from "@/lib/languages";
import { editEntryUrl, isGlossaryOnScreen } from "@/lib/glossary-url";
import { closeSheet, switchToEditSheet, type SheetName } from "@/lib/sheet-url";
import {
  saveEntry,
  type Entry,
  type EntryFailure,
  type Glossary,
} from "@/lib/storage";
import { useSheetSave } from "@/lib/use-sheet-save";

/** Everything an entry can hold, for a new entry or one to edit. */
export function EntryForm({
  sheet,
  glossary,
  entry,
  glossaryPicker,
}: {
  /** The sheet the form is in. */
  sheet: SheetName;
  /** The entry's glossary. Undefined until the person has chosen one. */
  glossary: Glossary | undefined;
  /** The entry to edit. */
  entry?: Entry;
  /** Draws the field that chooses the glossary, where the screen doesn't say. */
  glossaryPicker?: (error: string | undefined) => React.ReactNode;
}) {
  // The fields start from the entry the form opened with, and must not follow
  // it when the save lands.
  const [initial] = useState(entry);
  const { failure, handleSubmit } = useSheetSave<EntryFailure>({
    sheet,
    save: (values) =>
      saveEntry(
        {
          glossaryId: glossary?.id ?? "",
          term: values.get("term"),
          translations: values.getAll("translations"),
          exampleSentences: values.getAll("exampleSentences"),
          note: values.get("note"),
          tags: values.getAll("tags"),
        },
        entry?.id,
      ),
    onSaved: closeSheet,
  });
  const errors = failure?.error === "invalid" ? failure.fields : {};
  const firstLanguage = glossary && inLanguage(glossary.firstLanguage);
  const destinationLanguage =
    glossary && inLanguage(glossary.destinationLanguage);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        {glossaryPicker?.(errors.glossaryId)}
        <FormField
          label="Term"
          error={
            failure?.error === "duplicate-term" ? (
              <DuplicateTerm {...failure} />
            ) : (
              errors.term
            )
          }
        >
          {(control) => (
            <Input
              name="term"
              defaultValue={initial?.term}
              autoComplete="off"
              {...firstLanguage}
              {...control}
            />
          )}
        </FormField>
        <ListField
          name="translations"
          label="Translations"
          itemLabel="Translation"
          initialTexts={initial?.translations ?? []}
          isRequired
          errors={errors.translations}
        >
          {(control) => (
            <Input autoComplete="off" {...destinationLanguage} {...control} />
          )}
        </ListField>
        <ListField
          name="exampleSentences"
          label="Example sentences"
          itemLabel="Example sentence"
          initialTexts={initial?.exampleSentences ?? []}
          errors={errors.exampleSentences}
        >
          {(control) => <Textarea {...firstLanguage} {...control} />}
        </ListField>
        <FormField label="Note" error={errors.note}>
          {(control) => (
            <Textarea name="note" defaultValue={initial?.note} {...control} />
          )}
        </FormField>
        <ListField
          name="tags"
          label="Tags"
          itemLabel="Tag"
          initialTexts={initial?.tags ?? []}
          errors={errors.tags}
        >
          {(control) => <Input autoComplete="off" {...control} />}
        </ListField>
        {failure?.error === "storage-failed" && (
          <SaveFailedError advice="Try again, or export your data." />
        )}
        <Button type="submit">Save</Button>
      </FieldGroup>
    </form>
  );
}

function DuplicateTerm({
  glossaryId,
  existingEntryId,
}: {
  glossaryId: string;
  existingEntryId: string;
}) {
  return (
    <>
      This term is already in the glossary.
      <Link
        href={editEntryUrl(glossaryId, existingEntryId)}
        replace
        onNavigate={(event) => {
          if (!isGlossaryOnScreen(glossaryId)) return;
          event.preventDefault();
          switchToEditSheet(existingEntryId);
        }}
        className="flex min-h-11 w-fit items-center font-medium underline underline-offset-4"
      >
        Edit the existing entry
      </Link>
    </>
  );
}
