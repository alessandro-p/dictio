"use client";

import { useState } from "react";

import { FormField, SaveFailedError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { inLanguage } from "@/lib/languages";
import { closeSheet, isSheetOpen } from "@/lib/sheet-url";
import { saveEntry, type EntryFieldErrors, type Glossary } from "@/lib/storage";

export function NewEntryForm({ glossary }: { glossary: Glossary }) {
  const [errors, setErrors] = useState<EntryFieldErrors>({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A double tap would otherwise add the entry twice. So it stays true after
    // a save, as the sheet takes a moment to close.
    if (isSaving) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setIsSaving(true);
    const result = await saveEntry(glossary.id, values);
    if (result.ok) {
      // Closed meanwhile, the sheet that is open now is another one.
      if (form.isConnected && isSheetOpen("new-entry")) closeSheet();
      return;
    }

    setIsSaving(false);
    setErrors(result.error === "invalid" ? result.fields : {});
    setSaveFailed(result.error === "storage-failed");
  }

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
        {saveFailed && (
          <SaveFailedError advice="Try again, or export your data." />
        )}
        <Button type="submit">Save</Button>
      </FieldGroup>
    </form>
  );
}
