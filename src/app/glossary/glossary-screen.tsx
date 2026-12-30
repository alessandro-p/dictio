"use client";

import { ChevronLeftIcon, EllipsisIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { use, useRef, useTransition } from "react";
import { browser } from "react-dom";

import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryForm } from "@/components/entry-form";
import { EntryList } from "@/components/entry-list";
import { FormSheet } from "@/components/form-sheet";
import { GlossarySummary } from "@/components/glossary-summary";
import { MissingGlossary } from "@/components/missing-glossary";
import { PlusButton } from "@/components/plus-button";
import { TrainButton } from "@/components/train-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { useGlossaryId } from "@/lib/glossary-url";
import { startSearchIn } from "@/lib/search-start";
import { openSheet } from "@/lib/sheet-url";
import { useEntries, useGlossary } from "@/lib/storage";
import { useCardFocusAfterUndo } from "@/lib/use-card-focus-after-undo";
import { useEditButtons } from "@/lib/use-edit-buttons";

import { GlossarySettings } from "./glossary-settings";
import { GlossarySkeleton } from "./glossary-skeleton";

export function GlossaryScreen() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const id = useGlossaryId();
  return id === undefined ? <MissingGlossary /> : <StoredGlossary id={id} />;
}

function StoredGlossary({ id }: { id: string }) {
  const settingsRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const editButtons = useEditButtons();
  // Held here because the settings go as soon as the glossary does.
  const [isDeleting, startDeleting] = useTransition();
  const glossary = useGlossary(id);
  const entries = useEntries(id);

  useCardFocusAfterUndo({
    entries,
    canList: (entry) => entry.glossaryId === id,
    findEditButton: editButtons.find,
    findFallback: () => plusRef.current,
  });

  if (glossary === undefined || !entries) return <GlossarySkeleton />;
  if (glossary === null) {
    // Just deleted here, it needs no explaining on the way home.
    return isDeleting ? <GlossarySkeleton /> : <MissingGlossary />;
  }

  return (
    <div className="pb-20">
      <header className="flex items-start gap-1">
        <Link
          href="/"
          aria-label="Back to your glossaries"
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "-ml-2",
          })}
        >
          <ChevronLeftIcon className="size-5" />
        </Link>
        <h1 className="min-w-0 py-1.5 text-2xl wrap-anywhere">
          {glossary.name}
        </h1>
        <Link
          href="/search"
          aria-label="Search this glossary"
          onNavigate={() => startSearchIn(id)}
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "ml-auto",
          })}
        >
          <SearchIcon className="size-5" />
        </Link>
        <Button
          ref={settingsRef}
          variant="ghost"
          size="icon"
          aria-label="Glossary settings"
          className="-mr-2"
          onClick={() => openSheet("glossary-settings")}
        >
          <EllipsisIcon className="size-5" />
        </Button>
      </header>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <GlossarySummary glossary={glossary} />
        </p>
        <TrainButton glossary={glossary} />
      </div>
      <EditEntry
        entries={entries}
        findGlossary={({ glossaryId }) =>
          glossaryId === id ? glossary : undefined
        }
        // An entry further down the list than the cards go has no button yet.
        findOpener={(id) => editButtons.find(id) ?? plusRef.current}
      />
      {entries.length === 0 ? (
        <div className="flex flex-col gap-3 px-6 py-16 text-center">
          <p className="text-lg">No entries yet</p>
          <p className="text-muted-foreground">
            Tap + below to add a term with its translation.
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <EntryList entries={entries}>
            {(entry) => (
              <EntryCard
                entry={entry}
                glossary={glossary}
                editRef={editButtons.refFor(entry.id)}
              />
            )}
          </EntryList>
        </div>
      )}
      <FormSheet
        name="glossary-settings"
        title="Glossary settings"
        opener={settingsRef}
      >
        <GlossarySettings
          glossary={glossary}
          isDeleting={isDeleting}
          startDeleting={startDeleting}
        />
      </FormSheet>
      <PlusButton
        ref={plusRef}
        label="New entry"
        onClick={() => openSheet("new-entry")}
      />
      <FormSheet name="new-entry" title="New entry" opener={plusRef}>
        <EntryForm sheet="new-entry" glossary={glossary} />
      </FormSheet>
    </div>
  );
}
