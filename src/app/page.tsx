import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { SettingsLink } from "@/components/settings-link";
import { buttonVariants } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

import { HomeGlossaries } from "./home-glossaries";
import { HomeSkeleton } from "./home-skeleton";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-4xl tracking-tight">
          <Wordmark />
        </h1>
        <SettingsLink className="-mr-2" />
      </header>
      {/* Looks like the field it leads to. */}
      <Link
        href="/search"
        className={cn(
          buttonVariants({ variant: "outline" }),
          "justify-start border-input px-3 text-base font-normal text-muted-foreground",
        )}
      >
        <SearchIcon />
        Search every glossary
      </Link>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeGlossaries />
      </Suspense>
    </main>
  );
}
