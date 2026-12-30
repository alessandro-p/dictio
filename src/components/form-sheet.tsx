"use client";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { closeSheet, useOpenSheet, type SheetName } from "@/lib/sheet-url";

/**
 * A form over the current screen, open while the URL has its `sheet`
 * parameter. Open it with `openSheet` or `openEditSheet`.
 */
export function FormSheet({
  name,
  title,
  opener,
  children,
}: {
  name: SheetName;
  title: string;
  /** Where focus goes on closing, even when a link or reload opened the sheet. */
  opener: React.RefObject<HTMLElement | null> | (() => HTMLElement | null);
  children: React.ReactNode;
}) {
  // Not rendered when closed, which skips the closing animation. A save leaves
  // for another route, and that animation would play on the way back instead.
  if (useOpenSheet() !== name) return null;

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) closeSheet();
      }}
    >
      <SheetContent
        side="bottom"
        finalFocus={opener}
        className="mx-auto max-h-dvh w-full max-w-lg gap-0 rounded-t-2xl"
      >
        <SheetHeader className="pr-16">
          <SheetTitle className="text-lg">{title}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 overflow-y-auto p-4 pt-1">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
