"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";

import { BackLink } from "@/components/back-link";
import { EditEntry } from "@/components/edit-entry";
import { EntryCard } from "@/components/entry-card";
import { EntryList } from "@/components/entry-list";
import { entryCountText } from "@/components/glossary-summary";
import { ScreenHeading } from "@/components/screen-heading";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { searchEntries } from "@/lib/search";
import {
  clearSearchStart,
  searchStartGlossaryId,
  useSearchRestarts,
} from "@/lib/search-start";
import {
  compareEntries,
  passesFilters,
  useSearch,
  type Entry,
  type Search,
  type SearchFilters,
} from "@/lib/storage";
import { useFocusAfterUndo } from "@/lib/undo";
import { useEditButtons } from "@/lib/use-edit-buttons";
import { useShortcut } from "@/lib/use-shortcut";

import { FilterPicker } from "./filter-picker";

export function SearchScreen() {
  use(browser("Entries are stored in this browser's IndexedDB."));

  // Next.js keeps the screen after the person leaves it. Coming back finds the
  // search as it was, while opening search anew starts a new one. Opening it
  // from itself leaves the id as it was, so that is counted apart.
  const { bfcacheId } = useRouter();
  const restarts = useSearchRestarts();
  return <OpenSearch key={`${bfcacheId} ${restarts}`} />;
}

function OpenSearch() {
  const fieldRef = useRef<HTMLInputElement>(null);
  const hasOpened = useRef(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>(() => ({
    glossaryId: searchStartGlossaryId(),
  }));
  const search = useSearch(query, filters);
  const glossaries = search && [...search.glossaries.values()];
  // Until the glossaries are read, it is taken to be one of them.
  const isInGlossary =
    filters.glossaryId !== undefined &&
    search?.glossaries.has(filters.glossaryId) !== false;
  const label = isInGlossary ? "Search this glossary" : "Search every glossary";
  const editButtons = useEditButtons();
  /** The button that got focus when the last edit form closed. */
  const lastOpener = useRef<HTMLButtonElement>(null);

  useEffect(clearSearchStart, []);

  useShortcut("/", () => fieldRef.current?.focus());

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
    const isListed = search.entries.some(({ id }) => id === entry.id);
    // It is about to come, or to go, and a card that goes takes focus with it.
    if (isRestored !== isListed && passesFilters(entry, search.filters)) {
      return null;
    }
    const next = isRestored ? entry : findNeighbour(entry, search, query);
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
    <div className="pb-20 md:pb-0">
      <ScreenHeading className="sr-only">{label}</ScreenHeading>
      {/* The field goes below the back link, and past the page's padding, where
          larger text leaves it too little room for what it says. At the normal
          size, a phone 320px wide has these 18rem. */}
      <search className="@container">
        <div className="flex items-center gap-1 @max-2xs:flex-wrap">
          <BackLink />
          <Input
            ref={fieldRef}
            type="search"
            aria-label={label}
            placeholder={label}
            autoComplete="off"
            // The cancel button is too small to tap, too faint in the dark, and
            // not in every browser.
            className="@max-2xs:-mx-2 @max-2xs:grow @max-2xs:basis-full @max-2xs:px-2 [&::-webkit-search-cancel-button]:hidden"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </search>
      {search && glossaries ? (
        <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(8rem,100%),1fr))] gap-2">
          <FilterPicker
            label="Glossary"
            placeholder="Every glossary"
            emptyText="No glossaries found"
            options={glossaries.map(({ name }) => name)}
            value={glossaries.find(({ id }) => id === filters.glossaryId)?.name}
            onChange={(chosen) =>
              setFilters({
                ...filters,
                glossaryId: glossaries.find(({ name }) => name === chosen)?.id,
              })
            }
          />
          <FilterPicker
            label="Tag"
            placeholder="Any tag"
            emptyText="No tags found"
            options={search.tags}
            value={filters.tag}
            onChange={(tag) => setFilters({ ...filters, tag })}
          />
        </div>
      ) : (
        <Skeleton className="mt-2 h-11" />
      )}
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
        {!search && (isInGlossary || query.trim() !== "") ? (
          <Message>Loading your entries…</Message>
        ) : !search?.results ? (
          <Message>
            Find an entry by its term, translations, tags, note or example
            sentences.
          </Message>
        ) : search.results.size === 0 ? (
          <Message>No entries found</Message>
        ) : (
          <p className="sr-only">{entryCountText(search.results.size)} found</p>
        )}
      </div>
      {search?.results && search.results.size > 0 && (
        <div className="mt-4">
          {/* A new query or filter starts from the first cards again. */}
          <EntryList
            key={JSON.stringify([query, search.filters])}
            entries={[...search.results.keys()]}
          >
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
                  matches={search.results?.get(entry)}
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
function findNeighbour(
  deleted: Entry,
  { results, filters }: Search,
  query: string,
) {
  // The search is no longer one that finds it.
  if (!results || !passesFilters(deleted, filters)) return undefined;
  const left = [...results.keys()];
  const before = searchEntries([...left, deleted].sort(compareEntries), query);
  const place = [...before.keys()].indexOf(deleted);
  if (place === -1) return undefined;
  return left[place] ?? left.at(-1);
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-6 py-16 text-center text-muted-foreground">{children}</p>
  );
}
