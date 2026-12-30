"use client";

import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";

import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryList } from "@/components/entry-list";
import { entryCountText } from "@/components/glossary-summary";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchEntries } from "@/lib/search";
import { compareEntries, useSearch, type Entry } from "@/lib/storage";
import { useFocusAfterUndo } from "@/lib/undo";
import { useEditButtons } from "@/lib/use-edit-buttons";

export function SearchScreen() {
  use(browser("Entries are stored in this browser's IndexedDB."));

  // Next.js keeps the screen after the person leaves it. Coming back finds the
  // search as it was, while opening search anew starts a new one.
  return <Search key={useRouter().bfcacheId} />;
}

function Search() {
  const fieldRef = useRef<HTMLInputElement>(null);
  const hasOpened = useRef(false);
  const [query, setQuery] = useState("");
  const search = useSearch(query);
  const editButtons = useEditButtons();
  /** The button that got focus when the last edit form closed. */
  const lastOpener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Effects run again on coming back, when focus would bring up the keyboard
    // over the results.
    if (hasOpened.current) return;
    hasOpened.current = true;
    fieldRef.current?.focus();
  }, []);

  // To the restored entry's card, or the one that took the deleted one's place.
  useFocusAfterUndo(({ entry, isRestored }) => {
    if (!search) return null;
    const { entries, results } = search;
    // It is about to come.
    if (isRestored && !entries.some(({ id }) => id === entry.id)) return null;
    const next = isRestored ? entry : findNeighbour(entry, results, query);
    return (next && editButtons.find(next.id)) ?? fieldRef.current;
  });

  // After an edit the entry may no longer match, or not be among the first
  // cards. Its card then takes the focus it was given with it.
  useEffect(() => {
    if (lastOpener.current?.isConnected !== false) return;
    lastOpener.current = null;
    if (document.activeElement === document.body) {
      fieldRef.current?.focus({ preventScroll: true });
    }
  }, [search]);

  return (
    <div className="pb-20">
      <h1 className="sr-only">Search every glossary</h1>
      <search className="flex items-center gap-1">
        <Link
          href="/"
          aria-label="Back to your glossaries"
          className={buttonVariants({
            variant: "ghost",
            size: "icon",
            className: "-ml-2",
          })}
        >
          <ChevronLeftIcon className="size-5" />
        </Link>
        <Input
          ref={fieldRef}
          type="search"
          aria-label="Search every glossary"
          placeholder="Search every glossary"
          autoComplete="off"
          // Too small to tap, too faint in the dark, and not in every browser.
          className="[&::-webkit-search-cancel-button]:hidden"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </search>
      {search && (
        <EditEntry
          entries={search.entries}
          findGlossary={({ glossaryId }) => search.glossaries.get(glossaryId)}
          findOpener={(id) => {
            lastOpener.current = editButtons.find(id);
            return lastOpener.current ?? fieldRef.current;
          }}
        />
      )}
      <div role="status">
        {query.trim() === "" ? (
          <Message>
            Find an entry by its term, translations, tags, note or example
            sentences.
          </Message>
        ) : !search ? (
          <Message>Loading your entries…</Message>
        ) : search.results.length === 0 ? (
          <Message>No entries found</Message>
        ) : (
          <p className="sr-only">
            {entryCountText(search.results.length)} found
          </p>
        )}
      </div>
      {search && search.results.length > 0 && (
        <div className="mt-4">
          {/* A new query starts from the first cards again. */}
          <EntryList key={query} entries={search.results}>
            {(entry) => {
              const glossary = search.glossaries.get(entry.glossaryId);
              // Added in another tab since the glossaries were read, it comes
              // with the read that follows.
              if (!glossary) return null;
              return (
                <EntryCard
                  entry={entry}
                  glossary={glossary}
                  showsGlossary
                  editRef={editButtons.refFor(entry.id)}
                />
              );
            }}
          </EntryList>
        </div>
      )}
    </div>
  );
}

/** The result that took the place of a deleted one, or the last one left. */
function findNeighbour(deleted: Entry, results: Entry[], query: string) {
  const before = [...results, deleted].sort(compareEntries);
  const place = searchEntries(before, query).indexOf(deleted);
  // The query is no longer one that finds it.
  if (place === -1) return undefined;
  return results[place] ?? results.at(-1);
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-6 py-16 text-center text-muted-foreground">{children}</p>
  );
}
