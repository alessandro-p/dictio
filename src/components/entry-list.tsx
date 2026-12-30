"use client";

import { useEffect, useRef, useState } from "react";

import type { Entry } from "@/lib/storage";

const BATCH_SIZE = 50;

/**
 * Entries as a list of cards, in the order given. It renders 50, and 50 more
 * each time the person nears the bottom, because thousands of cards at once
 * would be slow. The parent draws each card, as entries can come from different
 * glossaries.
 */
export function EntryList<ListedEntry extends Entry>({
  entries,
  children,
}: {
  entries: ListedEntry[];
  children: (entry: ListedEntry) => React.ReactNode;
}) {
  const [limit, setLimit] = useState(BATCH_SIZE);
  const endRef = useRef<HTMLDivElement>(null);
  const hasMore = entries.length > limit;

  useEffect(() => {
    if (!endRef.current) return;
    const observer = new IntersectionObserver(
      (changes) => {
        if (changes.some(({ isIntersecting }) => isIntersecting)) {
          setLimit(limit + BATCH_SIZE);
        }
      },
      // Near is one more screen's height below what is visible.
      { rootMargin: "0px 0px 100%" },
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
    // Observing again for each batch reports an end that is still near. Left
    // alone, an observer only reports changes.
  }, [limit, hasMore]);

  return (
    <>
      <ul className="flex flex-col gap-4">
        {entries.slice(0, limit).map((entry) => (
          <li key={entry.id}>{children(entry)}</li>
        ))}
      </ul>
      {hasMore && <div ref={endRef} />}
    </>
  );
}
