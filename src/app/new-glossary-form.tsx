"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { LANGUAGES } from "@/lib/languages";
import { isSheetOpen } from "@/lib/sheet-url";
import { createGlossary, type GlossaryFieldErrors } from "@/lib/storage";

export function NewGlossaryForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<GlossaryFieldErrors>({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A double tap would otherwise find its own first save as a duplicate.
    if (isSaving) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setIsSaving(true);
    const result = await createGlossary(values);
    if (result.ok) {
      // Takes the sheet's history entry, so Back from the glossary goes home.
      // Only while this form's sheet is open: closed meanwhile, the entry is
      // home's own, or another sheet's. The form leaves the page a moment after
      // the URL changes, so both are asked.
      if (form.isConnected && isSheetOpen("new-glossary")) {
        router.replace(`/glossary?id=${result.id}`);
      }
      return;
    }

    setIsSaving(false);
    setErrors(fieldErrors(result));
    setSaveFailed(result.error === "storage-failed");
  }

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
        {saveFailed && (
          <FieldError>
            Couldn&apos;t save. Your changes are still here. Try again.
          </FieldError>
        )}
        <Button type="submit">Create glossary</Button>
      </FieldGroup>
    </form>
  );
}

type Failure = Extract<
  Awaited<ReturnType<typeof createGlossary>>,
  { ok: false }
>;

function fieldErrors(failure: Failure): GlossaryFieldErrors {
  switch (failure.error) {
    case "invalid":
      return failure.fields;
    case "duplicate-name":
      return { name: "You already have a glossary with this name." };
    case "storage-failed":
      return {};
  }
}

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error: string | undefined;
  children: (field: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => React.ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <Field data-invalid={error !== undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({
        id,
        "aria-invalid": error !== undefined,
        "aria-describedby": error && errorId,
      })}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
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
