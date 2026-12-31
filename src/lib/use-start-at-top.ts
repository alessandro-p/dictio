import "client-only";

import { useEffect, useRef } from "react";

/**
 * Has what a session goes on to start at its top, as the page stays where the
 * last card was answered. Focus it with `preventScroll`.
 */
export function useStartAtTop() {
  const hasStarted = useRef(false);
  useEffect(() => {
    // Effects run again on coming back, when the person's place should stay.
    if (hasStarted.current) return;
    hasStarted.current = true;
    document.documentElement.scrollTop = 0;
  }, []);
}
