"use client";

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
import { createGlossary, type GlossaryFieldErrors } from "@/lib/storage";

export function NewGlossaryForm() {
  const headingId = useId();
  const [errors, setErrors] = useState<GlossaryFieldErrors>({});
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A double tap would otherwise find its own first save as a duplicate.
    if (isSaving) return;
    const form = event.currentTarget;
    setIsSaving(true);
    const result = await createGlossary(Object.fromEntries(new FormData(form)));
    setIsSaving(false);

    setErrors(result.ok ? {} : fieldErrors(result));
    setSaveFailed(!result.ok && result.error === "storage-failed");
    if (result.ok) form.reset();
  }

  return (
    <form aria-labelledby={headingId} onSubmit={handleSubmit} noValidate>
      <FieldGroup>
        <h2 id={headingId} className="text-lg font-semibold">
          New glossary
        </h2>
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
