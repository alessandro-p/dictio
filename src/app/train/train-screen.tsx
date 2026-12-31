"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import { browser } from "react-dom";

import { MissingGlossary } from "@/components/missing-glossary";
import { useScreenGlossaryId } from "@/lib/glossary-url";
import { useEntries, useGlossary } from "@/lib/storage";

import { TrainSkeleton } from "./train-skeleton";
import { TrainingSession } from "./training-session";

export function TrainScreen() {
  use(browser("Entries are stored in this browser's IndexedDB."));

  const id = useScreenGlossaryId("/train");
  // Next.js keeps the screen after the person leaves it. Coming back finds the
  // session as it was, while Train starts a new one.
  const { bfcacheId } = useRouter();
  if (id === undefined) return <MissingGlossary />;
  return <StoredGlossary key={`${bfcacheId} ${id}`} id={id} />;
}

function StoredGlossary({ id }: { id: string }) {
  const glossary = useGlossary(id);
  const entries = useEntries(id);

  if (glossary === undefined || !entries) return <TrainSkeleton />;
  if (glossary === null) return <MissingGlossary />;
  return <TrainingSession glossary={glossary} entries={entries} />;
}
