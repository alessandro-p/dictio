import { useMediaQuery } from "@/lib/use-media-query";

/** Where Tailwind's `md:` starts too, which is 768px unless text is enlarged. */
const WIDE_SCREEN = "(min-width: 48rem)";

/** Whether dictio has its wide layout now, for use in event handlers. */
export function isWideScreen() {
  return window.matchMedia(WIDE_SCREEN).matches;
}

/**
 * Whether dictio has its wide layout. For what a screen has only in one of its
 * layouts and gives focus to. `md:` does for everything else.
 */
export function useIsWideScreen() {
  return useMediaQuery(WIDE_SCREEN);
}
