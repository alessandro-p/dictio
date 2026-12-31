import { Suspense } from "react";

import { ScreenHeading } from "@/components/screen-heading";
import { SearchLink } from "@/components/search-link";
import { SettingsLink } from "@/components/settings-link";
import { Wordmark } from "@/components/wordmark";

import { HomeGlossaries } from "./home-glossaries";
import { HomeSkeleton } from "./home-skeleton";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 md:p-6">
      {/* The top bar has all of this on a wide screen, but for a heading. */}
      <header className="flex items-center justify-between md:contents">
        <ScreenHeading className="text-4xl tracking-tight md:sr-only">
          <Wordmark />
        </ScreenHeading>
        <SettingsLink className="-mr-2 md:hidden" />
      </header>
      <SearchLink className="md:hidden" />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeGlossaries />
      </Suspense>
    </main>
  );
}
