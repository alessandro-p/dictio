import { useId } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";

/** A labelled control with its error, which a screen reader reads out with it. */
export function FormField({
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
