import { useEffect, useRef } from "react";

/**
 * Returns how to find what gets focus once an entry's edit form closes: the
 * Edit button of its card, or the fallback when it has none. The list can take
 * in the edit only after that, and the card then takes focus with it when it
 * leaves the list or moves past the cards on screen. The fallback gets it then.
 */
export function useFocusAfterEdit({
  findEditButton,
  findFallback,
}: {
  /** The Edit button of an entry's card, if it has one. */
  findEditButton: (entryId: string) => HTMLElement | null;
  /** What gets focus when no card can. */
  findFallback: () => HTMLElement | null;
}) {
  /** The button that got focus when the last edit form closed. */
  const lastOpener = useRef<HTMLElement>(null);

  // On each render, as any of them can be the one that takes the card away.
  useEffect(() => {
    if (lastOpener.current?.isConnected !== false) return;
    lastOpener.current = null;
    // The person may have gone on to something else meanwhile.
    if (document.activeElement === document.body) {
      // They may have scrolled far from where the fallback is.
      findFallback()?.focus({ preventScroll: true });
    }
  });

  return (entryId: string) => {
    lastOpener.current = findEditButton(entryId);
    return lastOpener.current ?? findFallback();
  };
}
