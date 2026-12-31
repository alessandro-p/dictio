"use client";

import { cn } from "cn";
import { useEffect, useId, useRef, useState } from "react";

import { EntryDetails } from "@/components/entry-details";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { inLanguage } from "@/lib/languages";
import { closeSheet, useOpenSheet } from "@/lib/sheet-url";
import type { Entry, Glossary } from "@/lib/storage";
import { useHiddenUndoBar } from "@/lib/undo";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useStartAtTop } from "@/lib/use-start-at-top";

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

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col py-4">
        {/* As tall as the screen, with the term in the middle. The header ends
            where one line of it does there: half the screen's height, less what
            is above and below the card. As that has nothing to do with what
            follows, the reveal doesn't move the term. */}
        <Card className="flex-1 text-center">
          <CardHeader className="min-h-[calc(50svh-5.25rem)] content-end justify-items-center">
            <CardTitle>
              <h2
                id={termId}
                {...inLanguage(glossary.firstLanguage)}
                // text-3xl, or as much of it as fits the longest word on a line
                // of a phone with larger text. A long word stops shrinking where
                // a line holds about twelve letters, and breaks.
                className="text-[length:min(1.875rem,max(1.125rem,14cqi,100cqi/var(--longest-word)))] leading-[1.2] wrap-anywhere"
                style={
                  {
                    "--longest-word": longestWordEms(entry.term),
                  } as React.CSSProperties
                }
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
                  "flex flex-col gap-3 *:items-center",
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
      {/* In reach however long the card is. The next button takes the place of
          the one tapped, so a second tap would answer a card, or give the next
          one away. The answers go below each other where larger text leaves
          them no room to keep their words on one line. */}
      <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-wrap gap-3 bg-background p-4 *:flex-1 *:basis-26">
        {isRevealed ? (
          <>
            <Button
              ref={nextRef}
              size="lg"
              onClick={ignoreSecondTap(() => onAnswer(true))}
            >
              I knew it
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={ignoreSecondTap(() => onAnswer(false))}
            >
              I didn&apos;t
            </Button>
          </>
        ) : (
          <Button
            ref={nextRef}
            size="lg"
            aria-describedby={termId}
            onClick={ignoreSecondTap(() => setIsRevealed(true))}
          >
            Show translations
          </Button>
        )}
      </div>
    </div>
  );
}

/** Letters as wide as they are tall. */
const SQUARE_LETTER =
  /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}]/u;

/**
 * About how many ems wide the term's longest word is. CSS can't measure it, so
 * other letters are taken to be a little wider than most are.
 */
function longestWordEms(term: string) {
  const widths = term
    .split(/\s+/)
    .map((word) =>
      Array.from(word).reduce(
        (ems, letter) => ems + (SQUARE_LETTER.test(letter) ? 1 : 0.65),
        0,
      ),
    );
  return Math.max(...widths);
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
