import "client-only";

import { useEffect, useEffectEvent, useRef } from "react";

import { openSheet } from "@/lib/sheet-url";
import { isWideScreen } from "@/lib/use-wide-screen";

/**
 * Has a key do something on wide screens, while the component calling this is on
 * screen. The key does nothing special while typing or with a dialog open.
 */
export function useShortcut(key: string, act: () => void) {
  const onPress = useEffectEvent(act);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== key || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!isWideScreen() || isTyping(event) || isDialogOpen()) return;
      // Or the field that gets focus would get the character too.
      event.preventDefault();
      onPress();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [key]);
}

function isTyping({ target }: KeyboardEvent) {
  return (
    target instanceof Element &&
    target.closest("input, textarea, select, [contenteditable]") !== null
  );
}

function isDialogOpen() {
  return document.querySelector("[role=dialog], [role=alertdialog]") !== null;
}

/**
 * Has `n` open New entry, unless told that nothing can be added. Returns how to
 * find what gets focus once the form closes: what had it when `n` was pressed,
 * or else the button that opens the form too.
 */
export function useNewEntryShortcut(
  buttonRef: React.RefObject<HTMLElement | null>,
  { isEnabled }: { isEnabled: boolean },
) {
  const focusedBefore = useRef<Element>(null);

  useShortcut("n", () => {
    if (!isEnabled) return;
    focusedBefore.current = document.activeElement;
    openSheet("new-entry");
  });

  return () => {
    const element = focusedBefore.current;
    focusedBefore.current = null;
    return element instanceof HTMLElement &&
      element.isConnected &&
      // Where moving to the screen left focus, not a place the person chose.
      !element.matches("body, h1")
      ? element
      : buttonRef.current;
  };
}
