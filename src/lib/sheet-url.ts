"use client";

import { useSearchParams } from "next/navigation";
import { z } from "zod";

/** The forms that open over a screen, as the `sheet` parameter names them. */
const sheetNameSchema = z.enum([
  "new-glossary",
  "glossary-settings",
  "new-entry",
  "edit",
]);

export type SheetName = z.infer<typeof sheetNameSchema>;

const entryIdSchema = z.uuid();

/** The sheet the URL asks for, if any. */
export function useOpenSheet(): SheetName | undefined {
  return sheetNameSchema.safeParse(useSearchParams().get("sheet")).data;
}

/**
 * The entry whose edit form the URL asks for. Undefined when it asks for no
 * edit form, null when it doesn't name an entry by an id.
 */
export function useEditedEntryId(): string | null | undefined {
  const id = entryIdSchema.safeParse(useSearchParams().get("entry"));
  return useOpenSheet() === "edit" ? (id.data ?? null) : undefined;
}

/** Whether the URL asks for this sheet right now, for use in event handlers. */
export function isSheetOpen(name: SheetName) {
  return new URLSearchParams(window.location.search).get("sheet") === name;
}

/** Opens a sheet over the current screen. */
export function openSheet(name: Exclude<SheetName, "edit">) {
  // A double tap must not leave a second entry for Back to go through.
  if (isSheetOpen(name)) return;
  const params = paramsWithoutSheet();
  params.set("sheet", name);
  showSheet(`?${params}`);
}

/** Opens an entry's edit form over the current screen, as `openSheet` does. */
export function openEditSheet(entryId: string) {
  const open = new URLSearchParams(window.location.search).get("entry");
  if (isSheetOpen("edit") && open === entryId) return;
  showSheet(editSearch(entryId));
}

/**
 * Has an entry's edit form take the place of the open sheet, history entry and
 * all, so closing it leads to where closing the first one would have.
 */
export function switchToEditSheet(entryId: string) {
  replaceSheet(editSearch(entryId));
}

/**
 * Shows a sheet as a new history entry. An open one covers the screen, so if the
 * URL already asks for a sheet, there is none to see, as for an entry that's
 * gone. Its history entry is taken over, or closing this one would lead back.
 */
function showSheet(search: string) {
  if (new URLSearchParams(window.location.search).has("sheet")) {
    replaceSheet(search);
  } else {
    window.history.pushState({ openedSheet: true }, "", search);
  }
}

function replaceSheet(search: string) {
  const { openedSheet } = window.history.state ?? {};
  window.history.replaceState({ openedSheet }, "", search);
}

function editSearch(entryId: string) {
  const params = paramsWithoutSheet();
  params.set("sheet", "edit");
  params.set("entry", entryId);
  return `?${params}`;
}

/** The parameters of the screen under the sheet. */
function paramsWithoutSheet() {
  const params = new URLSearchParams(window.location.search);
  params.delete("sheet");
  params.delete("entry");
  return params;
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
  const { pathname } = window.location;
  const params = paramsWithoutSheet();
  window.history.replaceState(
    null,
    "",
    params.size > 0 ? `${pathname}?${params}` : pathname,
  );
}
