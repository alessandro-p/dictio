"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { SearchLink } from "@/components/search-link";
import { SettingsLink } from "@/components/settings-link";
import { Wordmark } from "@/components/wordmark";
import { restartSearch } from "@/lib/search-start";
import { useShortcut } from "@/lib/use-shortcut";

/**
 * Over every screen but training on wide screens. On a phone each screen has a
 * top row of its own instead.
 */
export function TopBar() {
  return usePathname() === "/train" ? null : <Bar />;
}

function Bar() {
  const router = useRouter();
  const pathname = usePathname();
  useShortcut("/", () => {
    // The search screen has a field of its own to focus.
    if (pathname !== "/search") router.push("/search");
  });

  return (
    // As tall as the `md:scroll-pt-16` that the layout leaves for it.
    <header className="sticky top-0 z-20 hidden border-b bg-background md:block">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-4 px-6">
        <Link
          href="/"
          className="flex min-h-11 items-center font-heading text-2xl font-extrabold tracking-tight"
        >
          <Wordmark size={32} />
        </Link>
        <SearchLink
          className="mx-auto w-full max-w-md shrink"
          onNavigate={(event) => {
            // To the URL already open, it wouldn't start the screen afresh.
            if (pathname !== "/search") return;
            event.preventDefault();
            restartSearch();
          }}
        />
        <SettingsLink className="-mr-2" />
      </div>
    </header>
  );
}
