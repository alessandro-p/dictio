"use client";

import { PlusIcon } from "lucide-react";
import { use, useId, useRef } from "react";
import { browser } from "react-dom";

import { FormSheet } from "@/components/form-sheet";
import { Button } from "@/components/ui/button";
import { openSheet } from "@/lib/sheet-url";
import { useGlossaries, type Glossary } from "@/lib/storage";

import { GlossaryCard } from "./glossary-card";
import { HomeSkeleton } from "./home-skeleton";
import { NewGlossaryForm } from "./new-glossary-form";

export function HomeGlossaries() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const plusRef = useRef<HTMLButtonElement>(null);
  const glossaries = useGlossaries();
  if (!glossaries) return <HomeSkeleton />;

  return (
    // Room at the end to scroll the last card clear of the + button.
    <div className="pb-20">
      {glossaries.length === 0 ? (
        <Welcome />
      ) : (
        <GlossaryList glossaries={glossaries} />
      )}
      <Button
        ref={plusRef}
        size="icon"
        aria-label="New glossary"
        className="fixed inset-x-0 bottom-4 z-10 mx-auto size-14 rounded-full shadow-lg"
        onClick={() => openSheet("new-glossary")}
      >
        <PlusIcon className="size-6" />
      </Button>
      <FormSheet name="new-glossary" title="New glossary" opener={plusRef}>
        <NewGlossaryForm />
      </FormSheet>
    </div>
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

function GlossaryList({ glossaries }: { glossaries: Glossary[] }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="text-lg">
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
