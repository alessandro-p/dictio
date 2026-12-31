import type { Metadata } from "next";
import { Suspense } from "react";

import { SearchScreen } from "./search-screen";
import { SearchSkeleton } from "./search-skeleton";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-6">
      <Suspense fallback={<SearchSkeleton />}>
        <SearchScreen />
      </Suspense>
    </main>
  );
}
