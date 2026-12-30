import "client-only";

import { useEffect } from "react";

/**
 * Has a held Enter press one button or link only, once. The browser's key repeat
 * would go on to press whichever gets focus next.
 */
export function useSinglePress() {
  useEffect(() => {
    const stopRepeat = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || !event.repeat) return;
      // A text field still repeats it, for its new lines.
      const { target } = event;
      if (target instanceof Element && target.closest("button, a")) {
        event.preventDefault();
      }
    };
    document.addEventListener("keydown", stopRepeat, true);
    return () => document.removeEventListener("keydown", stopRepeat, true);
  }, []);
}
