import { useRef } from "react";

/** The Edit buttons of the cards on screen, by entry id, to give focus to. */
export function useEditButtons() {
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  return {
    /** Null for an entry without a card, such as one further down the list. */
    find: (entryId: string) => buttons.current.get(entryId) ?? null,
    /** For the `editRef` of the entry's card. */
    refFor: (entryId: string) => (button: HTMLButtonElement | null) => {
      if (!button) return;
      buttons.current.set(entryId, button);
      return () => void buttons.current.delete(entryId);
    },
  };
}
