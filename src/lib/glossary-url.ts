import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { z } from "zod";

const glossaryIdSchema = z.uuid();

/** The glossary the URL is about. Undefined when it names none by an id. */
export function useGlossaryId(): string | undefined {
  return glossaryIdSchema.safeParse(useSearchParams().get("id")).data;
}

/**
 * The glossary that the screen at this path is about, also while it is hidden.
 * Next.js keeps it mounted once the person has left, when the URL is already
 * another screen's. Following that URL would lose what they did there.
 */
export function useScreenGlossaryId(
  path: "/glossary" | "/train",
): string | undefined {
  const urlId = useGlossaryId();
  const isOnScreen = usePathname() === path;
  const [lastId, setLastId] = useState(urlId);
  if (isOnScreen && urlId !== lastId) setLastId(urlId);
  return isOnScreen ? urlId : lastId;
}

/** Where an entry's edit form opens over its glossary. */
export function editEntryUrl(glossaryId: string, entryId: string) {
  const params = { id: glossaryId, sheet: "edit", entry: entryId };
  return `/glossary?${new URLSearchParams(params)}`;
}

/** Whether the person is at this glossary right now, for use in event handlers. */
export function isGlossaryOnScreen(id: string) {
  return isAt("/glossary", id);
}

/** Whether the screen the person is at can open this glossary's edit forms. */
export function canEditOnScreen(glossaryId: string) {
  return (
    window.location.pathname === "/search" ||
    isAt("/glossary", glossaryId) ||
    isAt("/train", glossaryId)
  );
}

function isAt(path: string, glossaryId: string) {
  const { pathname, search } = window.location;
  return (
    pathname === path && new URLSearchParams(search).get("id") === glossaryId
  );
}
