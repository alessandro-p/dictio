"use client";

import { useState } from "react";

import { FormField, SaveFailedError } from "@/components/form-field";
import { glossaryLanguages } from "@/components/glossary-summary";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { glossaryFieldErrors } from "@/lib/glossary-field-errors";
import { closeSheet, isSheetOpen } from "@/lib/sheet-url";
import { renameGlossary, type Glossary } from "@/lib/storage";

import { DeleteGlossary, type Deletion } from "./delete-glossary";

export function GlossarySettings({
  glossary,
  ...deletion
}: { glossary: Glossary } & Deletion) {
  return (
    <div className="flex flex-col gap-5">
      <RenameForm glossary={glossary} />
      <Separator />
      <DeleteGlossary glossary={glossary} {...deletion} />
    </div>
  );
}

function RenameForm({ glossary }: { glossary: Glossary }) {
  // The field starts from the name the sheet opened with, and must not follow
  // it when the save lands: Base UI warns about a default that changes.
  const [initialName] = useState(glossary.name);
  const [nameError, setNameError] = useState<string>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    const form = event.currentTarget;
    const name = new FormData(form).get("name");
    setIsSaving(true);
    const result = await renameGlossary(glossary.id, name);
    setIsSaving(false);
    if (result.ok) {
      // Closed meanwhile, the sheet that is open now is another one.
      if (form.isConnected && isSheetOpen("glossary-settings")) closeSheet();
      return;
    }

    setNameError(glossaryFieldErrors(result).name);
    setSaveFailed(result.error === "storage-failed");
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <FormField label="Name" error={nameError}>
          {(field) => (
            <Input
              name="name"
              autoComplete="off"
              defaultValue={initialName}
              {...field}
            />
          )}
        </FormField>
        <Field>
          <FieldTitle>Languages</FieldTitle>
          <p>{glossaryLanguages(glossary)}</p>
          <FieldDescription>
            A glossary&apos;s languages can&apos;t be changed once it&apos;s
            created.
          </FieldDescription>
        </Field>
        {saveFailed && <SaveFailedError />}
        <Button type="submit">Save</Button>
      </FieldGroup>
    </form>
  );
}
