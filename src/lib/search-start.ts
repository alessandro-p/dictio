import "client-only";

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
