"use client";

import { XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ScreenNotice } from "@/components/screen-notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { shuffle } from "@/lib/shuffle";
import type { Entry, Glossary } from "@/lib/storage";
import { useSinglePress } from "@/lib/use-single-press";

import { TrainingCard } from "./training-card";
import { TrainingResult } from "./training-result";

type Session = {
  /** The ids of the entries to show, in the order they come. */
  deck: string[];
  /** Whether the person knew each entry they answered, by id. */
  answers: ReadonlyMap<string, boolean>;
  /** Set for good, or an entry that Undo brings back would resume it. */
  hasEnded: boolean;
};

function startSession(entries: Entry[]): Session {
  return {
    deck: shuffle(entries.map(({ id }) => id)),
    answers: new Map(),
    hasEnded: false,
  };
}

/** Goes through a glossary's entries once, up to a score. Nothing is stored. */
export function TrainingSession({
  glossary,
  entries,
}: {
  glossary: Glossary;
  entries: Entry[];
}) {
  const [session, setSession] = useState(() => startSession(entries));
  const { deck, answers, hasEnded } = session;
  const glossaryUrl = `/glossary?id=${glossary.id}`;
  // Focus moves along with the session, so a held key would run through it.
  useSinglePress();

  if (deck.length === 0) {
    // The first entry has come from another tab.
    if (entries.length > 0) setSession(startSession(entries));
    return (
      <ScreenNotice
        title="Training can't start"
        href={glossaryUrl}
        action="Go to the glossary"
      >
        This glossary has no entries yet. Add one, then train on it.
      </ScreenNotice>
    );
  }

  // An entry can go meanwhile, deleted in another tab.
  const stored = new Map(entries.map((entry) => [entry.id, entry]));
  const nextId = deck.find((id) => stored.has(id) && !answers.has(id));
  const next = nextId === undefined ? undefined : stored.get(nextId);
  if (!next && !hasEnded) setSession({ ...session, hasEnded: true });

  const isTraining = next !== undefined && !hasEnded;
  return (
    <>
      <header className="-mx-2 flex items-center">
        {isTraining && (
          <Button
            variant="ghost"
            onClick={() => setSession({ ...session, hasEnded: true })}
          >
            End session
          </Button>
        )}
        <Link
          href={glossaryUrl}
          aria-label="Close training"
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "ml-auto",
          })}
        >
          <XIcon className="size-5" />
        </Link>
      </header>
      {isTraining ? (
        <>
          <h1 className="sr-only">Training on {glossary.name}</h1>
          <TrainingCard
            key={next.id}
            entry={next}
            glossary={glossary}
            onAnswer={(knewIt) =>
              setSession({
                ...session,
                answers: new Map(answers).set(next.id, knewIt),
              })
            }
          />
        </>
      ) : (
        <TrainingResult
          glossary={glossary}
          entries={entries}
          answers={answers}
          onRetry={(missed) => setSession(startSession(missed))}
        />
      )}
    </>
  );
}
