/** Where an entry's edit form opens over its glossary. */
export function editEntryUrl(glossaryId: string, entryId: string) {
  const params = { id: glossaryId, sheet: "edit", entry: entryId };
  return `/glossary?${new URLSearchParams(params)}`;
}

/** Whether the person is at this glossary right now, for use in event handlers. */
export function isGlossaryOnScreen(id: string) {
  const { pathname, search } = window.location;
  return (
    pathname === "/glossary" && new URLSearchParams(search).get("id") === id
  );
}

/** Whether the screen the person is at can open this glossary's edit forms. */
export function canEditOnScreen(glossaryId: string) {
  return (
    window.location.pathname === "/search" || isGlossaryOnScreen(glossaryId)
  );
}
