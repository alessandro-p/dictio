import { useMediaQuery } from "@/lib/use-media-query";

/** Whether the person has asked their device to move less on screen. */
export function useReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
