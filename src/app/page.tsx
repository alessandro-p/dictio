import { Suspense } from "react";

import { HomeGlossaries } from "./home-glossaries";
import { HomeSkeleton } from "./home-skeleton";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4">
      <h1 className="text-4xl font-semibold tracking-tight">dictio</h1>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeGlossaries />
      </Suspense>
    </main>
  );
}
