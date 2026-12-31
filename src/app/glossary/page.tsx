import type { Metadata } from "next";
import { Suspense } from "react";

import { GlossaryScreen } from "./glossary-screen";
import { GlossarySkeleton } from "./glossary-skeleton";

export const metadata: Metadata = { title: "Glossary" };

export default function GlossaryPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-6">
      <Suspense fallback={<GlossarySkeleton />}>
        <GlossaryScreen />
      </Suspense>
    </main>
  );
}
