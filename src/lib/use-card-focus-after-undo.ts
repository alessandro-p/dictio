import { compareEntries, type Entry } from "@/lib/storage";
import { useFocusAfterUndo } from "@/lib/undo";

/**
 * Once the Undo bar has closed, focuses the restored entry's card in a list, or
 * the one that took the deleted one's place.
 */
export function useCardFocusAfterUndo({
  entries,
  canList,
  findEditButton,
  findFallback,
}: {
  /** The list, in `compareEntries` order. Undefined while loading. */
  entries: Entry[] | undefined;
  /** Whether the list is one that has this entry, unless it's deleted. */
  canList: (entry: Entry) => boolean;
  /** The Edit button of an entry's card, if it has one. */
  findEditButton: (entryId: string) => HTMLElement | null;
  /** What gets focus when no card can. */
  findFallback: () => HTMLElement | null;
}) {
  useFocusAfterUndo(({ entry, isRestored }) => {
    if (!entries || !canList(entry)) return findFallback();
    const isListed = entries.some((other) => other.id === entry.id);
    // It is about to come, or to go, and a card that goes takes focus with it.
    if (isRestored !== isListed) return null;
    const next = isRestored
      ? entry
      : (entries.find((other) => compareEntries(other, entry) > 0) ??
        entries.at(-1));
    return (next && findEditButton(next.id)) ?? findFallback();
  });
}
