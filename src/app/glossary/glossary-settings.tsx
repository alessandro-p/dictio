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
import { closeSheet } from "@/lib/sheet-url";
import {
  renameGlossary,
  type Glossary,
  type GlossaryFailure,
} from "@/lib/storage";
import { useSheetSave } from "@/lib/use-sheet-save";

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
  const { failure, handleSubmit } = useSheetSave<GlossaryFailure>({
    sheet: "glossary-settings",
    save: (values) => renameGlossary(glossary.id, values.get("name")),
    onSaved: closeSheet,
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <FormField label="Name" error={glossaryFieldErrors(failure).name}>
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
        {failure?.error === "storage-failed" && <SaveFailedError />}
        <Button type="submit">Save</Button>
      </FieldGroup>
    </form>
  );
}
