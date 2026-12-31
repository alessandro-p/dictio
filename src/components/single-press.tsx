"use client";

import { useEffect } from "react";

/**
 * Has a held key act once in the whole app. The browser repeats the key, and
 * each repeat goes to what has focus by then, such as a form that the press has
 * just opened. So Enter repeats only to add lines to the text area it was
 * pressed in, and a character only in the field it was pressed in. Keys that
 * move focus or delete text repeat as ever.
 */
export function SinglePress() {
  useEffect(() => {
    /** What had focus when each key that is down was pressed, by its code. */
    const pressedOn = new Map<string, EventTarget | null>();

    const handleKeyDown = (event: KeyboardEvent) => {
      const { code, key, target } = event;
      if (!event.repeat) {
        pressedOn.set(code, target);
        return;
      }
      const isEnter = key === "Enter";
      const isCharacter = key.length === 1;
      if (!isEnter && !isCharacter) return;
      const isWherePressed = pressedOn.get(code) === target;
      const canRepeat = isCharacter || target instanceof HTMLTextAreaElement;
      if (isWherePressed && canRepeat) return;
      event.preventDefault();
      // Base UI's menu items act on the key themselves.
      event.stopPropagation();
    };
    const handleKeyUp = ({ code }: KeyboardEvent) => pressedOn.delete(code);

    // On the way down from the window, before React or Base UI can hear it.
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
    };
  }, []);

  return null;
}
