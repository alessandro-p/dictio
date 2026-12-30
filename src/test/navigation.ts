/**
 * What dictio uses of `next/navigation`, over jsdom's own history. There is no
 * Next.js router in a unit test, so vitest.setup.ts puts this in its place.
 */
import { useMemo, useSyncExternalStore } from "react";

const URL_CHANGE = "test:url-change";

/**
 * Next.js's router follows pushState and replaceState, which fire no event of
 * their own. Has them fire one for the hooks below to follow.
 */
export function announceUrlChanges() {
  for (const method of ["pushState", "replaceState"] as const) {
    const change = history[method].bind(history);
    history[method] = (...args) => {
      change(...args);
      window.dispatchEvent(new Event(URL_CHANGE));
    };
  }
}

function subscribe(listener: () => void) {
  const events = [URL_CHANGE, "popstate"];
  events.forEach((event) => window.addEventListener(event, listener));
  return () =>
    events.forEach((event) => window.removeEventListener(event, listener));
}

// document.location, because some tests replace window.location.
export function usePathname() {
  return useSyncExternalStore(subscribe, () => document.location.pathname);
}

export function useSearchParams() {
  const search = useSyncExternalStore(
    subscribe,
    () => document.location.search,
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}

const router = {
  push: (url: string) => history.pushState(null, "", url),
  replace: (url: string) => history.replaceState(null, "", url),
  // Tests leave a route by unmounting it, so none is ever shown again.
  bfcacheId: "test",
};

export function useRouter() {
  return router;
}
