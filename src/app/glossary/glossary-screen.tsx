"use client";

import { EllipsisIcon, PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { use, useRef, useTransition } from "react";
import { browser } from "react-dom";

import { BackLink } from "@/components/back-link";
import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryForm } from "@/components/entry-form";
import { EntryList } from "@/components/entry-list";
import { FormSheet } from "@/components/form-sheet";
import { GlossarySummary } from "@/components/glossary-summary";
import { MissingGlossary } from "@/components/missing-glossary";
import { PlusButton } from "@/components/plus-button";
import { ScreenHeading } from "@/components/screen-heading";
import { SettingsLink } from "@/components/settings-link";
import { TrainButton } from "@/components/train-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { useScreenGlossaryId } from "@/lib/glossary-url";
import { startSearchIn } from "@/lib/search-start";
import { openSheet } from "@/lib/sheet-url";
import { useEntries, useGlossary } from "@/lib/storage";
import { useCardFocusAfterUndo } from "@/lib/use-card-focus-after-undo";
import { useEditButtons } from "@/lib/use-edit-buttons";
import { useFocusAfterEdit } from "@/lib/use-focus-after-edit";
import { useNewEntryShortcut } from "@/lib/use-shortcut";
import { useIsWideScreen } from "@/lib/use-wide-screen";

import { GlossarySettings } from "./glossary-settings";
import { GlossarySkeleton } from "./glossary-skeleton";

export function GlossaryScreen() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const id = useScreenGlossaryId("/glossary");
  if (id === undefined) return <MissingGlossary />;
  // The key resets the state StoredGlossary holds itself, which would otherwise
  // carry over to another glossary.
  return <StoredGlossary key={id} id={id} />;
}

function StoredGlossary({ id }: { id: string }) {
  const settingsRef = useRef<HTMLButtonElement>(null);
  /** The + button, or what a wide screen has in its place. */
  const addRef = useRef<HTMLButtonElement>(null);
  const isWide = useIsWideScreen();
  const editButtons = useEditButtons();
  // Held here because the settings go as soon as the glossary does.
  const [isDeleting, startDeleting] = useTransition();
  const glossary = useGlossary(id);
  const entries = useEntries(id);

  useCardFocusAfterUndo({
    entries,
    canList: (entry) => entry.glossaryId === id,
    findEditButton: editButtons.find,
    findFallback: () => addRef.current,
  });
  const findEditOpener = useFocusAfterEdit({
    findEditButton: editButtons.find,
    findFallback: () => addRef.current,
  });
  const findNewEntryOpener = useNewEntryShortcut(addRef, {
    isEnabled: Boolean(glossary && entries),
  });

  if (glossary === undefined || !entries) return <GlossarySkeleton />;
  if (glossary === null) {
    // Just deleted here, it needs no explaining on the way home.
    return isDeleting ? <GlossarySkeleton /> : <MissingGlossary />;
  }

  return (
    <div className="pb-20 md:pb-0">
      {/* The title goes below the buttons where larger text leaves it no room
          beside them. At the normal size, a phone 320px wide has these 18rem. */}
      <header className="@container">
        <div className="flex items-start gap-1 @max-2xs:flex-wrap @max-2xs:justify-end @max-2xs:gap-x-0">
          <BackLink />
          <ScreenHeading className="min-w-0 flex-1 py-1.5 text-2xl wrap-anywhere md:py-1 md:text-3xl @max-2xs:order-last @max-2xs:basis-full">
            {glossary.name}
          </ScreenHeading>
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
          <SettingsLink className="md:hidden" />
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
        </div>
      </header>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <GlossarySummary glossary={glossary} />
        </p>
        <div className="flex gap-2">
          <TrainButton
            glossary={glossary}
            variant={isWide ? "outline" : "default"}
          />
          {isWide && (
            <Button ref={addRef} onClick={() => openSheet("new-entry")}>
              <PlusIcon />
              New entry
            </Button>
          )}
        </div>
      </div>
      <EditEntry
        entries={entries}
        findGlossary={({ glossaryId }) =>
          glossaryId === id ? glossary : undefined
        }
        findOpener={findEditOpener}
      />
      {entries.length === 0 ? (
        <div className="flex flex-col gap-3 px-6 py-16 text-center">
          <p className="text-lg">No entries yet</p>
          <p className="text-muted-foreground">
            {isWide ? "Use New entry" : "Tap + below"} to add a term with its
            translation.
          </p>
        </div>
      ) : (
        <div className="mt-6 md:mx-auto md:max-w-2xl">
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
      {!isWide && (
        <PlusButton
          ref={addRef}
          label="New entry"
          onClick={() => openSheet("new-entry")}
        />
      )}
      <FormSheet name="new-entry" title="New entry" opener={findNewEntryOpener}>
        <EntryForm sheet="new-entry" glossary={glossary} />
      </FormSheet>
    </div>
  );
}
