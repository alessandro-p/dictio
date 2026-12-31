"use client";

import { cn } from "cn";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";

import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryList } from "@/components/entry-list";
import { ScreenHeading } from "@/components/screen-heading";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Entry, Glossary } from "@/lib/storage";
import { useCardFocusAfterUndo } from "@/lib/use-card-focus-after-undo";
import { useEditButtons } from "@/lib/use-edit-buttons";
import { useFocusAfterEdit } from "@/lib/use-focus-after-edit";
import { useStartAtTop } from "@/lib/use-start-at-top";

/** The score, and the missed entries to correct or to train on again. */
export function TrainingResult({
  glossary,
  entries,
  answers,
  onRetry,
}: {
  glossary: Glossary;
  /** The glossary's entries as they are now. */
  entries: Entry[];
  /** Whether the person knew each entry they answered, by id. */
  answers: ReadonlyMap<string, boolean>;
  /** Starts a session of only the missed entries given. */
  onRetry: (missed: Entry[]) => void;
}) {
  const scoreId = useId();
  const missedId = useId();
  const retryRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLAnchorElement>(null);
  const hasTakenFocus = useRef(false);
  const editButtons = useEditButtons();
  const missed = entries.filter(({ id }) => answers.get(id) === false);
  const knownCount = [...answers.values()].filter(Boolean).length;
  const findNextControl = () => retryRef.current ?? doneRef.current;
  useStartAtTop();

  useEffect(() => {
    // Effects run again on coming back, when the person's place in the list
    // should stay.
    if (hasTakenFocus.current) return;
    hasTakenFocus.current = true;
    (retryRef.current ?? doneRef.current)?.focus({ preventScroll: true });
  }, []);

  useCardFocusAfterUndo({
    entries: missed,
    canList: ({ id }) => answers.get(id) === false,
    findEditButton: editButtons.find,
    findFallback: findNextControl,
  });
  // An entry that wasn't missed has no card here.
  const findEditOpener = useFocusAfterEdit({
    findEditButton: editButtons.find,
    findFallback: findNextControl,
  });

  return (
    <div className="pb-20 md:pb-0">
      <ScreenHeading id={scoreId} className="mt-6 text-center text-3xl">
        You knew {knownCount} of {answers.size}
      </ScreenHeading>
      <div className="mt-6 flex flex-col gap-3">
        {missed.length > 0 && (
          <Button
            ref={retryRef}
            size="lg"
            aria-describedby={scoreId}
            onClick={() => onRetry(missed)}
          >
            Train missed entries
          </Button>
        )}
        <Link
          ref={doneRef}
          href={`/glossary?id=${glossary.id}`}
          aria-describedby={scoreId}
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          Done
        </Link>
      </div>
      <EditEntry
        entries={entries}
        findGlossary={({ glossaryId }) =>
          glossaryId === glossary.id ? glossary : undefined
        }
        findOpener={findEditOpener}
      />
      {missed.length > 0 && (
        <section aria-labelledby={missedId} className="mt-8">
          <p id={missedId} className="mb-3 text-muted-foreground">
            Entries you missed
          </p>
          <EntryList entries={missed}>
            {(entry) => (
              <EntryCard
                entry={entry}
                glossary={glossary}
                editRef={editButtons.refFor(entry.id)}
              />
            )}
          </EntryList>
        </section>
      )}
    </div>
  );
}
