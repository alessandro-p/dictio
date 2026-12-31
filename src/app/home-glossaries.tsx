"use client";

import { FolderPlusIcon, PlusIcon } from "lucide-react";
import { use, useId, useRef } from "react";
import { browser } from "react-dom";

import { FormSheet } from "@/components/form-sheet";
import { PlusButton } from "@/components/plus-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { openSheet } from "@/lib/sheet-url";
import {
  useExportReminderSnoozedUntil,
  useGlossaries,
  useLastExport,
  useLastGlossaryId,
  type Glossary,
} from "@/lib/storage";
import { useFocusAfterUndo } from "@/lib/undo";
import { useNewEntryShortcut } from "@/lib/use-shortcut";
import { useIsWideScreen } from "@/lib/use-wide-screen";

import { ExportReminder } from "./export-reminder";
import { GlossaryCard } from "./glossary-card";
import { HomeSkeleton } from "./home-skeleton";
import { NewEntryForm } from "./new-entry-form";
import { NewGlossaryForm } from "./new-glossary-form";

export function HomeGlossaries() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  /** The + button, or what a wide screen has in its place. */
  const addRef = useRef<HTMLButtonElement>(null);
  /** Only on a wide screen with glossaries, where it isn't what adds entries. */
  const newGlossaryRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const glossaries = useGlossaries();
  const lastGlossaryId = useLastGlossaryId();
  const lastExport = useLastExport();
  const snoozedUntil = useExportReminderSnoozedUntil();
  const isWide = useIsWideScreen();
  const hasGlossaries = glossaries !== undefined && glossaries.length > 0;
  const findNewEntryOpener = useNewEntryShortcut(addRef, {
    isEnabled: hasGlossaries,
  });
  useFocusAfterUndo(() => addRef.current);
  if (
    !glossaries ||
    lastGlossaryId === undefined ||
    lastExport === undefined ||
    snoozedUntil === undefined
  ) {
    return <HomeSkeleton />;
  }

  const openNewGlossary = () => openSheet("new-glossary");
  return (
    <div className="pb-20 md:pb-0">
      <ExportReminder
        hasEntries={glossaries.some(({ entryCount }) => entryCount > 0)}
        lastExport={lastExport}
        snoozedUntil={snoozedUntil}
        findNextFocus={() => headingRef.current ?? addRef.current}
      />
      {hasGlossaries ? (
        <GlossaryList glossaries={glossaries} headingRef={headingRef}>
          {isWide && (
            <>
              <Button
                ref={newGlossaryRef}
                variant="outline"
                onClick={openNewGlossary}
              >
                <FolderPlusIcon />
                New glossary
              </Button>
              <Button ref={addRef} onClick={() => openSheet("new-entry")}>
                <PlusIcon />
                New entry
              </Button>
            </>
          )}
        </GlossaryList>
      ) : (
        <Welcome
          action={
            isWide && (
              <Button ref={addRef} onClick={openNewGlossary}>
                <FolderPlusIcon />
                New glossary
              </Button>
            )
          }
        />
      )}
      {!isWide &&
        (hasGlossaries ? (
          <AddMenu buttonRef={addRef} />
        ) : (
          <PlusButton
            ref={addRef}
            label="New glossary"
            onClick={openNewGlossary}
          />
        ))}
      {hasGlossaries && (
        <FormSheet
          name="new-entry"
          title="New entry"
          opener={findNewEntryOpener}
        >
          <NewEntryForm
            glossaries={glossaries}
            lastGlossaryId={lastGlossaryId}
          />
        </FormSheet>
      )}
      <FormSheet
        name="new-glossary"
        title="New glossary"
        opener={() => newGlossaryRef.current ?? addRef.current}
      >
        <NewGlossaryForm />
      </FormSheet>
    </div>
  );
}

/** The + button, once there is a glossary for an entry to go into. */
function AddMenu({
  buttonRef,
}: {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<PlusButton ref={buttonRef} label="Add" />}
      />
      {/* Keeps the menu inside the page's <main>, for people who go from one
          landmark to the next. */}
      <div ref={containerRef} />
      <DropdownMenuContent
        container={containerRef}
        side="top"
        align="center"
        className="w-auto"
      >
        <DropdownMenuItem onClick={() => openSheet("new-entry")}>
          New entry
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openSheet("new-glossary")}>
          New glossary
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Welcome({
  action,
}: {
  /** The button for the first glossary, where there is no + for it. */
  action: React.ReactNode;
}) {
  return (
    <section className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h2 className="text-lg">Welcome to dictio</h2>
      <p className="text-muted-foreground">
        Collect the terms you&apos;re learning, with their translations, and
        train on them. Start with a glossary{action ? "." : ": tap + below."}
      </p>
      {action}
    </section>
  );
}

function GlossaryList({
  glossaries,
  headingRef,
  children,
}: {
  glossaries: Glossary[];
  headingRef: React.Ref<HTMLHeadingElement>;
  /** Buttons that add to them, beside the heading. */
  children: React.ReactNode;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2
          ref={headingRef}
          id={headingId}
          // For the export reminder to leave focus on.
          tabIndex={-1}
          className="flex-1 text-lg md:text-3xl"
        >
          Your glossaries
        </h2>
        {children}
      </div>
      <ul className="flex flex-col gap-4 md:grid md:grid-cols-2">
        {glossaries.map((glossary) => (
          <li key={glossary.id}>
            <GlossaryCard glossary={glossary} />
          </li>
        ))}
      </ul>
    </section>
  );
}
