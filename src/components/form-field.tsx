import { useId } from "react";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";

/** What ties a control to its label and error, to spread on the control. */
export type ControlProps = {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

/** A labelled control with its error, which a screen reader reads out with it. */
export function FormField({
  label,
  actions,
  error,
  children,
}: {
  label: string;
  /** Buttons that act on the whole field, beside its label. */
  actions?: React.ReactNode;
  error: React.ReactNode;
  children: (control: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const isInvalid = error !== undefined;

  return (
    <Field data-invalid={isInvalid}>
      <div className="flex flex-wrap items-center justify-between">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="-mr-2 ml-auto flex">{actions}</div>
      </div>
      {children({
        id,
        "aria-invalid": isInvalid,
        "aria-describedby": isInvalid ? errorId : undefined,
      })}
      <FieldError id={errorId}>{error}</FieldError>
    </Field>
  );
}

/** Says that a save failed for a reason no field can fix. */
export function SaveFailedError({ advice = "Try again." }) {
  return (
    <FieldError>
      {`Couldn't save. Your changes are still here. ${advice}`}
    </FieldError>
  );
}
