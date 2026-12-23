"use client";

import { use, useId } from "react";
import { browser } from "react-dom";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { languageName } from "@/lib/languages";
import { useGlossaries } from "@/lib/storage";

import { HomeSkeleton } from "./home-skeleton";
import { NewGlossaryForm } from "./new-glossary-form";

export function HomeGlossaries() {
  use(browser("Glossaries are stored in this browser's IndexedDB."));

  const headingId = useId();
  const glossaries = useGlossaries();
  if (!glossaries) return <HomeSkeleton />;

  return (
    <div className="flex flex-col gap-8">
      <NewGlossaryForm />
      <section aria-labelledby={headingId} className="flex flex-col gap-4">
        <h2 id={headingId} className="text-lg font-semibold">
          Your glossaries
        </h2>
        {glossaries.length === 0 && (
          <p className="text-muted-foreground">No glossaries yet.</p>
        )}
        <ul className="flex flex-col gap-4">
          {glossaries.map((glossary) => (
            <li key={glossary.id}>
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h3 className="wrap-anywhere">{glossary.name}</h3>
                  </CardTitle>
                  <CardDescription>
                    {languageName(glossary.firstLanguage)} →{" "}
                    {languageName(glossary.destinationLanguage)}
                  </CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
