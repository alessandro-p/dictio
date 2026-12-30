import "client-only";

import { useSyncExternalStore } from "react";
import { z } from "zod";

import { THEME_KEY } from "@/lib/theme";

/** What Appearance is set to. "device" follows the device's own setting. */
const themeSchema = z.enum(["light", "dark", "device"]).catch("device");
export type Theme = z.infer<typeof themeSchema>;

/** A choice that couldn't be stored, which lasts until the page is reloaded. */
let unstoredTheme: Theme | undefined;
const listeners = new Set<() => void>();

export function getTheme(): Theme {
  if (unstoredTheme) return unstoredTheme;
  try {
    return themeSchema.parse(localStorage.getItem(THEME_KEY));
  } catch {
    // The browser blocks localStorage.
    return "device";
  }
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
    unstoredTheme = undefined;
  } catch {
    unstoredTheme = theme;
  }
  listeners.forEach((listener) => listener());
}

/** Calls the listener when the theme is set, in this tab or another. */
export function subscribeToTheme(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useTheme() {
  return useSyncExternalStore(subscribeToTheme, getTheme);
}
