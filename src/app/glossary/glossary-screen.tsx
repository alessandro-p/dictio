"use client";

import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use } from "react";
import { browser } from "react-dom";
import { z } from "zod";

import { GlossarySummary } from "@/components/glossary-summary";
import { buttonVariants } from "@/components/ui/button";
import { useGlossary } from "@/lib/storage";

import { GlossarySkeleton } from "./glossary-skeleton";

const glossaryIdSchema = z.uuid();

export function GlossaryScreen() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const id = glossaryIdSchema.safeParse(useSearchParams().get("id"));
  return id.success ? <StoredGlossary id={id.data} /> : <MissingGlossary />;
}

function StoredGlossary({ id }: { id: string }) {
  const glossary = useGlossary(id);
  if (glossary === undefined) return <GlossarySkeleton />;
  if (glossary === null) return <MissingGlossary />;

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
      </header>
      <p className="mt-1 text-sm text-muted-foreground">
        <GlossarySummary glossary={glossary} />
      </p>
      {glossary.entryCount === 0 && (
        <p className="py-16 text-center text-lg">No entries yet</p>
      )}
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
