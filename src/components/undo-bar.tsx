"use client";

import { cn } from "cn";
import { XIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { inLanguage } from "@/lib/languages";
import { restoreEntry } from "@/lib/storage";
import {
  endUndo,
  setUndoFailure,
  useIsUndoBarHidden,
  useUndo,
  type Undo,
} from "@/lib/undo";

const FAILURES = {
  "duplicate-term": "This term is already in the glossary.",
  "missing-glossary": "Its glossary is gone, so it can't come back.",
  "storage-failed": "Couldn't undo. Try again.",
};

/**
 * Offers to bring back the last entry deleted, until the person dismisses it or
 * deletes another. It is as tall as its text, and at the end of the page rather
 * than over it: there it takes up room of its own, between the last card and
 * the + button, in the `pb-20` that screens leave for that button. On a wide
 * screen, without that button, it is a smaller toast after all of the screen.
 */
export function UndoBar() {
  const undo = useUndo();
  const isHidden = useIsUndoBarHidden();

  return (
    <section
      // Hidden rather than gone, as a new bar would take focus on coming back.
      hidden={isHidden}
      // Without a name it is no landmark, as there is nothing in it.
      aria-label={undo && "Deleted entry"}
      className={cn(
        undo &&
          "sticky bottom-20 z-10 mx-auto -mt-20 mb-20 flex w-[calc(100%-2rem)] max-w-lg flex-wrap items-center rounded-xl border bg-popover py-1 pr-1 pl-4 text-sm text-popover-foreground shadow-lg md:bottom-6 md:mt-0 md:mb-6 md:w-fit md:min-w-80",
      )}
    >
      {/* Always here, as screen readers only announce changes to a live region
          they already know. */}
      <div
        role="status"
        // The buttons go below it once they leave it less than this.
        className="min-w-0 flex-1 basis-32"
      >
        {undo && (
          // The key has an equal term announced again when it's another entry's.
          <p key={undo.entry.id} className="line-clamp-2 wrap-anywhere">
            Deleted “
            <span {...inLanguage(undo.language)}>{undo.entry.term}</span>”.
          </p>
        )}
        {undo?.failure && (
          <p className="text-destructive">{FAILURES[undo.failure]}</p>
        )}
      </div>
      {undo && <UndoActions key={undo.entry.id} entry={undo.entry} />}
    </section>
  );
}

function UndoActions({ entry }: Pick<Undo, "entry">) {
  const undoRef = useRef<HTMLButtonElement>(null);

  // The deleted card had focus. Undo is far from it in the tab order, so it is
  // the one place that keeps it within reach of the keyboard.
  useEffect(() => {
    // A sheet that the person has opened meanwhile keeps it.
    if (document.activeElement?.closest('[role="dialog"]')) return;
    undoRef.current?.focus({ preventScroll: true });
  }, []);

  async function handleUndo() {
    // Taken away first, so that a second failure is announced too.
    setUndoFailure(entry);
    const result = await restoreEntry(entry);
    if (result.ok) endUndo(entry, { isRestored: true });
    else setUndoFailure(entry, result.error);
  }

  return (
    <div className="ml-auto flex">
      <Button ref={undoRef} variant="ghost" onClick={handleUndo}>
        Undo
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Dismiss"
        onClick={() => endUndo(entry, { isRestored: false })}
      >
        <XIcon />
      </Button>
    </div>
  );
}
