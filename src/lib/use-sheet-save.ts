"use client";

import { useState } from "react";

import { isSheetOpen, type SheetName } from "@/lib/sheet-url";

/**
 * Submits a form in a sheet: saves its values, then either moves on or keeps
 * the form open with the reason it failed.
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
    if (result.ok) {
      // Closed meanwhile, the sheet that is open now is another one. The form
      // leaves the page a moment after the URL changes, so both are asked.
      if (form.isConnected && isSheetOpen(sheet)) onSaved(result);
      return;
    }

    setIsSaving(false);
    setFailure(result);
  }

  return {
    /** Why the last save failed. */
    failure,
    handleSubmit,
  };
}
