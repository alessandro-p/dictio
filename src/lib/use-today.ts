import "client-only";

import { useSyncExternalStore } from "react";

import { today } from "@/lib/calendar-date";

/** An installed dictio can stay open for days, so it looks every minute. */
function subscribe(listener: () => void) {
  const interval = setInterval(listener, 60_000);
  return () => clearInterval(interval);
}

/** The person's current day, also once it has changed. */
export function useToday() {
  return useSyncExternalStore(subscribe, today);
}
