"use client";

import { cn } from "cn";
import { useEffect, useId, useRef, useState } from "react";

import { EntryDetails } from "@/components/entry-details";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { inLanguage } from "@/lib/languages";
import { closeSheet, useOpenSheet } from "@/lib/sheet-url";
import type { Entry, Glossary } from "@/lib/storage";
import { useHiddenUndoBar } from "@/lib/undo";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** One term to recall. Give it the entry's id as its key, to start hidden. */
export function TrainingCard({
  entry,
  glossary,
  onAnswer,
}: {
  entry: Entry;
  glossary: Glossary;
  onAnswer: (knewIt: boolean) => void;
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const isMotionReduced = useReducedMotion();
  const termId = useId();
  /** The button to go on with: the reveal, then the first of the answers. */
  const nextRef = useRef<HTMLButtonElement>(null);
  useHiddenUndoBar();
  useNoSheet();
  useStartAtTop();

  useEffect(() => {
    // Always in view already, while the page may be scrolled down a long card.
    nextRef.current?.focus({ preventScroll: true });
  }, [isRevealed]);

  /**
   * The next button takes the place of the one tapped, so the second click of a
   * double click would answer a card, or give the next one away.
   */
  const unlessDoubleClick = (act: () => void) => (event: React.MouseEvent) => {
    if (event.detail <= 1) act();
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col py-4">
        {/* As tall as the screen, so that the reveal doesn't move the term. */}
        <Card className="flex-1">
          <CardHeader>
            <CardTitle>
              <h2
                id={termId}
                {...inLanguage(glossary.firstLanguage)}
                className="w-fit text-3xl wrap-anywhere"
              >
                {entry.term}
              </h2>
            </CardTitle>
          </CardHeader>
          {/* Always here, as screen readers only announce changes to a live
              region they already know. */}
          <CardContent aria-live="polite">
            {isRevealed && (
              <div
                className={cn(
                  "flex flex-col gap-3",
                  !isMotionReduced &&
                    "animate-in duration-200 fade-in-0 slide-in-from-top-2",
                )}
              >
                <EntryDetails entry={entry} glossary={glossary} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      {/* In reach however long the card is. */}
      <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-3 bg-background p-4 *:flex-1">
        {isRevealed ? (
          <>
            <Button
              ref={nextRef}
              size="lg"
              onClick={unlessDoubleClick(() => onAnswer(true))}
            >
              I knew it
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={unlessDoubleClick(() => onAnswer(false))}
            >
              I didn&apos;t
            </Button>
          </>
        ) : (
          <Button
            ref={nextRef}
            size="lg"
            aria-describedby={termId}
            onClick={unlessDoubleClick(() => setIsRevealed(true))}
          >
            Show translations
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Scrolls to the top for a new card, as the page stays where the last one was
 * answered.
 */
function useStartAtTop() {
  const hasStarted = useRef(false);
  useEffect(() => {
    // Effects run again on coming back, when the person's place should stay.
    if (hasStarted.current) return;
    hasStarted.current = true;
    document.documentElement.scrollTop = 0;
  }, []);
}

/**
 * Takes an edit form out of the URL, as there is no editing while training. A
 * reload or the browser's Forward button can bring one, which would otherwise
 * open once the session ends.
 */
function useNoSheet() {
  const sheet = useOpenSheet();
  useEffect(() => {
    if (sheet) closeSheet();
  }, [sheet]);
}
