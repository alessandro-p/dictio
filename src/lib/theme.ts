/** Where `localStorage` has the theme that the person chose. */
export const THEME_KEY = "theme";

/**
 * Puts a theme on the page: "light", "dark", or for anything else the device's.
 * It can use nothing from outside itself, as its source goes into THEME_SCRIPT.
 */
export function applyTheme(theme: string | null | undefined) {
  const isDark =
    theme === "dark" ||
    (theme !== "light" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
}

/**
 * Applies the stored theme while the browser parses the page, before it paints
 * anything. Reading `localStorage` throws where the browser blocks it.
 */
export const THEME_SCRIPT = `{let theme;try{theme=localStorage.getItem("${THEME_KEY}")}catch{}(${applyTheme})(theme)}`;
