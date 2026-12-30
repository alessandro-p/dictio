"use client";

import { useRouter } from "next/navigation";

import { FormField, SaveFailedError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { glossaryFieldErrors } from "@/lib/glossary-field-errors";
import { LANGUAGES } from "@/lib/languages";
import { createGlossary, type GlossaryFailure } from "@/lib/storage";
import { useSheetSave } from "@/lib/use-sheet-save";

export function NewGlossaryForm() {
  const router = useRouter();
  const { failure, handleSubmit } = useSheetSave<
    GlossaryFailure,
    { ok: true; id: string }
  >({
    sheet: "new-glossary",
    save: (values) => createGlossary(Object.fromEntries(values)),
    // Takes the sheet's history entry, so Back from the glossary goes home.
    onSaved: ({ id }) => router.replace(`/glossary?id=${id}`),
  });
  const errors = glossaryFieldErrors(failure);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <FormField label="Name" error={errors.name}>
          {(field) => <Input name="name" autoComplete="off" {...field} />}
        </FormField>
        <FormField label="First language" error={errors.firstLanguage}>
          {(field) => <LanguagePicker name="firstLanguage" {...field} />}
        </FormField>
        <FormField
          label="Destination language"
          error={errors.destinationLanguage}
        >
          {(field) => <LanguagePicker name="destinationLanguage" {...field} />}
        </FormField>
        {failure?.error === "storage-failed" && <SaveFailedError />}
        <Button type="submit">Create glossary</Button>
      </FieldGroup>
    </form>
  );
}

function LanguagePicker(props: React.ComponentProps<typeof NativeSelect>) {
  return (
    <NativeSelect {...props}>
      <NativeSelectOption value="">Choose a language</NativeSelectOption>
      {LANGUAGES.map(({ code, name }) => (
        <NativeSelectOption key={code} value={code}>
          {name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
