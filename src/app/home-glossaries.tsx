"use client";

import { use, useId, useRef } from "react";
import { browser } from "react-dom";

import { FormSheet } from "@/components/form-sheet";
import { PlusButton } from "@/components/plus-button";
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
    <div className="pb-20">
      {glossaries.length === 0 ? (
        <Welcome />
      ) : (
        <GlossaryList glossaries={glossaries} />
      )}
      <PlusButton
        ref={plusRef}
        label="New glossary"
        onClick={() => openSheet("new-glossary")}
      />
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
