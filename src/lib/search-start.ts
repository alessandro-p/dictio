import "client-only";

import { useSyncExternalStore } from "react";

/**
 * The glossary that the search about to open is for. Kept here rather than in
 * the URL, which never has a search's filters.
 */
let glossaryId: string | undefined;

/** Has the next search to open start in this glossary. */
export function startSearchIn(id: string) {
  glossaryId = id;
}

export function searchStartGlossaryId() {
  return glossaryId;
}

/** Leaves the searches after this one to start in every glossary. */
export function clearSearchStart() {
  glossaryId = undefined;
}

let restarts = 0;
const listeners = new Set<() => void>();

/** Has the search that is on screen start anew. */
export function restartSearch() {
  restarts += 1;
  for (const listener of listeners) listener();
}

/** Changes with every restart, for a search to take as part of its key. */
export function useSearchRestarts() {
  return useSyncExternalStore(subscribe, () => restarts);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
