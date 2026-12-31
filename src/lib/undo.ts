import "client-only";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

import type { LanguageCode } from "@/lib/languages";
import type { Entry, RestoreFailure } from "@/lib/storage";

/** The last entry deleted in this tab, which can be brought back. */
export type Undo = {
  entry: Entry;
  /** The language of the entry's term. */
  language: LanguageCode;
  /** Why the last try didn't bring it back. */
  failure?: RestoreFailure | undefined;
};

/** How an undo ended: with its entry back, or with the bar dismissed. */
type UndoEnd = { entry: Entry; isRestored: boolean };

// Kept outside the screens, so that going to another one doesn't lose it.
let undo: Undo | undefined;
/** Set until the screen has taken the focus that the bar had. */
let undoEnd: UndoEnd | undefined;
let isBarHidden = false;
const listeners = new Set<() => void>();

function update(next: {
  undo?: Undo | undefined;
  undoEnd?: UndoEnd | undefined;
}) {
  ({ undo, undoEnd } = next);
  announce();
}

function announce() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What the Undo bar offers to bring back, if anything. */
export function useUndo(): Undo | undefined {
  return useSyncExternalStore(
    subscribe,
    () => undo,
    () => undefined,
  );
}

/** Whether the screen has no room for the Undo bar at the moment. */
export function useIsUndoBarHidden() {
  return useSyncExternalStore(
    subscribe,
    () => isBarHidden,
    () => false,
  );
}

/** Keeps the Undo bar off the screen while the component calling it is on it. */
export function useHiddenUndoBar() {
  useLayoutEffect(() => {
    const setHidden = (isHidden: boolean) => {
      isBarHidden = isHidden;
      announce();
    };
    setHidden(true);
    return () => setHidden(false);
  }, []);
}

/** Offers to bring back an entry just deleted, in place of the one before it. */
export function offerUndo(entry: Entry, language: LanguageCode) {
  update({ undo: { entry, language } });
}

/** Says why an entry didn't come back, or takes that away before another try. */
export function setUndoFailure(entry: Entry, failure?: RestoreFailure) {
  // Another entry deleted meanwhile has taken over the bar. Or a double tap on
  // Undo brought this one back, and then found its term taken by itself.
  if (undo?.entry.id === entry.id) update({ undo: { ...undo, failure } });
}

/** Closes the bar on this entry, and has the screen take over its focus. */
export function endUndo(entry: Entry, { isRestored }: { isRestored: boolean }) {
  if (undo?.entry.id === entry.id) update({ undoEnd: { entry, isRestored } });
}

/** Closes the bar if its entry was in this glossary, which has been deleted. */
export function withdrawUndo(glossaryId: string) {
  if (undo?.entry.glossaryId === glossaryId) update({});
}

/** Closes the bar whatever its entry, as every glossary has been replaced. */
export function withdrawEveryUndo() {
  update({});
}

/**
 * Focuses what this screen finds, once the Undo bar has closed and left focus
 * nowhere. While it finds nothing, as when still loading, each render asks
 * again.
 */
export function useFocusAfterUndo(find: (end: UndoEnd) => HTMLElement | null) {
  const end = useSyncExternalStore(
    subscribe,
    () => undoEnd,
    () => undefined,
  );

  useEffect(() => {
    const target = end && find(end);
    if (!target) return;
    // The person may have gone on to something else meanwhile.
    if (document.activeElement === document.body) {
      // Undo is a request to see the entry. Closing the bar isn't one, and the
      // person may have scrolled far from where the entry was.
      target.focus({ preventScroll: !end.isRestored });
    }
    update({ undo });
  });
}
