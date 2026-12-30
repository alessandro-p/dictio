import { Suspense } from "react";

import { SearchScreen } from "./search-screen";
import { SearchSkeleton } from "./search-skeleton";

export default function SearchPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4">
      <Suspense fallback={<SearchSkeleton />}>
        <SearchScreen />
      </Suspense>
    </main>
  );
}
