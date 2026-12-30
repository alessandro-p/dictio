"use client";

import { useSearchParams } from "next/navigation";
import { z } from "zod";

/** The forms that open over a screen, as the `sheet` parameter names them. */
const sheetNameSchema = z.enum([
  "new-glossary",
  "glossary-settings",
  "new-entry",
]);

export type SheetName = z.infer<typeof sheetNameSchema>;

/** The sheet the URL asks for, if any. */
export function useOpenSheet(): SheetName | undefined {
  return sheetNameSchema.safeParse(useSearchParams().get("sheet")).data;
}

/** Whether the URL asks for this sheet right now, for use in event handlers. */
export function isSheetOpen(name: SheetName) {
  return new URLSearchParams(window.location.search).get("sheet") === name;
}

/** Opens a sheet over the current screen, as a new history entry. */
export function openSheet(name: SheetName) {
  // A double tap must not leave a second entry for Back to go through.
  if (isSheetOpen(name)) return;
  const params = new URLSearchParams(window.location.search);
  params.set("sheet", name);
  window.history.pushState({ openedSheet: true }, "", `?${params}`);
}

let isLeaving = false;

/** Closes the open sheet by leaving its history entry. */
export function closeSheet() {
  if (isLeaving) return;
  if (window.history.state?.openedSheet) {
    // Going back takes a moment, and asking twice would leave the screen too.
    isLeaving = true;
    window.addEventListener("popstate", () => (isLeaving = false), {
      once: true,
    });
    window.history.back();
    return;
  }

  // The sheet was opened by a link, so the entry before it, if there is one,
  // isn't the screen underneath.
  const { pathname, search } = window.location;
  const params = new URLSearchParams(search);
  params.delete("sheet");
  window.history.replaceState(
    null,
    "",
    params.size > 0 ? `${pathname}?${params}` : pathname,
  );
}
