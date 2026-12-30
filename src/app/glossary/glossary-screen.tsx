"use client";

import { ChevronLeftIcon, EllipsisIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useRef, useTransition } from "react";
import { browser } from "react-dom";
import { z } from "zod";

import { FormSheet } from "@/components/form-sheet";
import { GlossarySummary } from "@/components/glossary-summary";
import { Button, buttonVariants } from "@/components/ui/button";
import { openSheet } from "@/lib/sheet-url";
import { useGlossary } from "@/lib/storage";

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
  // Held here because the settings go as soon as the glossary does.
  const [isDeleting, startDeleting] = useTransition();
  const glossary = useGlossary(id);
  if (glossary === undefined) return <GlossarySkeleton />;
  if (glossary === null) {
    // Just deleted here, it needs no explaining on the way home.
    return isDeleting ? <GlossarySkeleton /> : <MissingGlossary />;
  }

  return (
    <>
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
        <Button
          ref={settingsRef}
          variant="ghost"
          size="icon"
          aria-label="Glossary settings"
          className="-mr-2 ml-auto"
          onClick={() => openSheet("glossary-settings")}
        >
          <EllipsisIcon className="size-5" />
        </Button>
      </header>
      <p className="mt-1 text-sm text-muted-foreground">
        <GlossarySummary glossary={glossary} />
      </p>
      {glossary.entryCount === 0 && (
        <p className="py-16 text-center text-lg">No entries yet</p>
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
    </>
  );
}

function MissingGlossary() {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl">This glossary isn&apos;t here</h1>
      <p className="text-muted-foreground">
        Glossaries live only in the browser that created them. This one may have
        been deleted, or made in another browser.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go to your glossaries
      </Link>
    </div>
  );
}
