"use client";

import { useLayoutEffect } from "react";

import { applyTheme } from "@/lib/theme";
import { getTheme, subscribeToTheme } from "@/lib/use-theme";

/** Keeps the page in the chosen theme, once THEME_SCRIPT has set it. */
export function ThemeSync() {
  useLayoutEffect(() => {
    const device = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => applyTheme(getTheme());
    // In development React's Strict Mode clears what the script set.
    apply();
    const unsubscribe = subscribeToTheme(apply);
    device.addEventListener("change", apply);
    return () => {
      unsubscribe();
      device.removeEventListener("change", apply);
    };
  }, []);

  return null;
}
