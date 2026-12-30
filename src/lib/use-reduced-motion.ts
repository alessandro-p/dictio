import "client-only";

import { useSyncExternalStore } from "react";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)");

function subscribe(listener: () => void) {
  const query = reducedMotion();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Whether the person has asked their device to move less on screen. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => reducedMotion().matches);
}
