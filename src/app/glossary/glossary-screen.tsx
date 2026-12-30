"use client";

import { ChevronLeftIcon, EllipsisIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useRef, useTransition } from "react";
import { browser } from "react-dom";
import { z } from "zod";

import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryForm } from "@/components/entry-form";
import { EntryList } from "@/components/entry-list";
import { FormSheet } from "@/components/form-sheet";
import { GlossarySummary } from "@/components/glossary-summary";
import { PlusButton } from "@/components/plus-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { startSearchIn } from "@/lib/search-start";
import { openSheet } from "@/lib/sheet-url";
import { compareEntries, useEntries, useGlossary } from "@/lib/storage";
import { useFocusAfterUndo } from "@/lib/undo";
import { useEditButtons } from "@/lib/use-edit-buttons";

import { GlossarySettings } from "./glossary-settings";
import { GlossarySkeleton } from "./glossary-skeleton";

const glossaryIdSchema = z.uuid();

export function GlossaryScreen() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const id = glossaryIdSchema.safeParse(useSearchParams().get("id"));
  return id.success ? <StoredGlossary id={id.data} /> : <MissingGlossary />;
}

function StoredGlossary({ id }: { id: string }) {
  const settingsRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const editButtons = useEditButtons();
  // Held here because the settings go as soon as the glossary does.
  const [isDeleting, startDeleting] = useTransition();
  const glossary = useGlossary(id);
  const entries = useEntries(id);

  // To the restored entry's card, or the one that took the deleted one's place.
  useFocusAfterUndo(({ entry, isRestored }) => {
    if (!entries || entry.glossaryId !== id) return plusRef.current;
    const isListed = entries.some((other) => other.id === entry.id);
    // It is about to come, or to go, and a card that goes takes focus with it.
    if (isRestored !== isListed) return null;
    const next = isRestored
      ? entry
      : (entries.find((other) => compareEntries(other, entry) > 0) ??
        entries.at(-1));
    return (next && editButtons.find(next.id)) ?? plusRef.current;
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
      <p className="mt-1 text-sm text-muted-foreground">
        <GlossarySummary glossary={glossary} />
      </p>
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

function MissingGlossary() {
  const homeRef = useRef<HTMLAnchorElement>(null);
  useFocusAfterUndo(() => homeRef.current);

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl">This glossary isn&apos;t here</h1>
      <p className="text-muted-foreground">
        Glossaries live only in the browser that created them. This one may have
        been deleted, or made in another browser.
      </p>
      <Link ref={homeRef} href="/" className={buttonVariants()}>
        Go to your glossaries
      </Link>
    </div>
  );
}
