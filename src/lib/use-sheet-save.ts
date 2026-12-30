"use client";

import { useState } from "react";
import { flushSync } from "react-dom";

import { isSheetOpen, type SheetName } from "@/lib/sheet-url";

/**
 * Submits a form in a sheet: saves its values, then either moves on or keeps
 * the form open with the reason it failed, taking the person to it.
 */
export function useSheetSave<
  Failure extends { ok: false },
  Saved extends { ok: true } = { ok: true },
>({
  sheet,
  save,
  onSaved,
}: {
  /** The sheet the form is in. */
  sheet: SheetName;
  save: (values: FormData) => Promise<Saved | Failure>;
  /** Leaves the sheet. Not called if the person has already closed it. */
  onSaved: (saved: Saved) => void;
}) {
  const [failure, setFailure] = useState<Failure>();
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A double tap would otherwise save twice. So it stays true after a save,
    // as the sheet takes a moment to close.
    if (isSaving) return;
    const form = event.currentTarget;
    setIsSaving(true);
    const result = await save(new FormData(form));
    // Closed meanwhile, the sheet that is open now is another one. The form
    // leaves the page a moment after the URL changes, so both are asked.
    const isStillOpen = () => form.isConnected && isSheetOpen(sheet);
    if (result.ok) {
      if (isStillOpen()) onSaved(result);
      return;
    }

    // Rendered at once, so that the message is there to go to.
    flushSync(() => {
      setIsSaving(false);
      setFailure(result);
    });
    if (isStillOpen()) goToFailure(form);
  }

  return {
    /** Why the last save failed. */
    failure,
    handleSubmit,
  };
}

/**
 * Focuses the first invalid field and brings the first message into view, either
 * of which may be out of sight in a long form. A failure that no field can fix
 * has only the message.
 */
function goToFailure(form: HTMLFormElement) {
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  // A tall field can fill the sheet, leaving its message below.
  form.querySelector('[role="alert"]')?.scrollIntoView({ block: "nearest" });
}
