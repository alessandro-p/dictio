"use client";

import { FormField, SaveFailedError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { inLanguage } from "@/lib/languages";
import { closeSheet } from "@/lib/sheet-url";
import { saveEntry, type EntryFailure, type Glossary } from "@/lib/storage";
import { useSheetSave } from "@/lib/use-sheet-save";

export function NewEntryForm({ glossary }: { glossary: Glossary }) {
  const { failure, handleSubmit } = useSheetSave<EntryFailure>({
    sheet: "new-entry",
    save: (values) => saveEntry(glossary.id, Object.fromEntries(values)),
    onSaved: closeSheet,
  });
  const errors = failure?.error === "invalid" ? failure.fields : {};

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <FormField label="Term" error={errors.term}>
          {(field) => (
            <Input
              name="term"
              autoComplete="off"
              {...inLanguage(glossary.firstLanguage)}
              {...field}
            />
          )}
        </FormField>
        <FormField label="Translation" error={errors.translation}>
          {(field) => (
            <Input
              name="translation"
              autoComplete="off"
              {...inLanguage(glossary.destinationLanguage)}
              {...field}
            />
          )}
        </FormField>
        {failure?.error === "storage-failed" && (
          <SaveFailedError advice="Try again, or export your data." />
        )}
        <Button type="submit">Save</Button>
      </FieldGroup>
    </form>
  );
}
