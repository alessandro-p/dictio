"use client";

import { use, useId, useRef } from "react";
import { browser } from "react-dom";

import { FormSheet } from "@/components/form-sheet";
import { PlusButton } from "@/components/plus-button";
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

import { ExportReminder } from "./export-reminder";
import { GlossaryCard } from "./glossary-card";
import { HomeSkeleton } from "./home-skeleton";
import { NewEntryForm } from "./new-entry-form";
import { NewGlossaryForm } from "./new-glossary-form";

export function HomeGlossaries() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const plusRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const glossaries = useGlossaries();
  const lastGlossaryId = useLastGlossaryId();
  const lastExport = useLastExport();
  const snoozedUntil = useExportReminderSnoozedUntil();
  useFocusAfterUndo(() => plusRef.current);
  if (
    !glossaries ||
    lastGlossaryId === undefined ||
    lastExport === undefined ||
    snoozedUntil === undefined
  ) {
    return <HomeSkeleton />;
  }

  return (
    <div className="pb-20">
      <ExportReminder
        hasEntries={glossaries.some(({ entryCount }) => entryCount > 0)}
        lastExport={lastExport}
        snoozedUntil={snoozedUntil}
        findNextFocus={() => headingRef.current ?? plusRef.current}
      />
      {glossaries.length === 0 ? (
        <Welcome />
      ) : (
        <GlossaryList glossaries={glossaries} headingRef={headingRef} />
      )}
      {glossaries.length === 0 ? (
        <PlusButton
          ref={plusRef}
          label="New glossary"
          onClick={() => openSheet("new-glossary")}
        />
      ) : (
        <>
          <AddMenu buttonRef={plusRef} />
          <FormSheet name="new-entry" title="New entry" opener={plusRef}>
            <NewEntryForm
              glossaries={glossaries}
              lastGlossaryId={lastGlossaryId}
            />
          </FormSheet>
        </>
      )}
      <FormSheet name="new-glossary" title="New glossary" opener={plusRef}>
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

function Welcome() {
  return (
    <section className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <h2 className="text-lg">Welcome to dictio</h2>
      <p className="text-muted-foreground">
        Collect the terms you&apos;re learning, with their translations, and
        train on them. Start with a glossary: tap + below.
      </p>
    </section>
  );
}

function GlossaryList({
  glossaries,
  headingRef,
}: {
  glossaries: Glossary[];
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2
        ref={headingRef}
        id={headingId}
        // For the export reminder to leave focus on.
        tabIndex={-1}
        className="text-lg"
      >
        Your glossaries
      </h2>
      <ul className="flex flex-col gap-4">
        {glossaries.map((glossary) => (
          <li key={glossary.id}>
            <GlossaryCard glossary={glossary} />
          </li>
        ))}
      </ul>
    </section>
  );
}
