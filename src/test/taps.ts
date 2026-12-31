import { act } from "@testing-library/react";

/** When the last tap was, in ms. */
let clock = 0;

/** Longer than between the taps of a double tap. */
const PAUSE_MS = 1000;

/**
 * A test taps faster than any person, and jsdom has no layout, so it has every
 * tap at 0,0. Without this, dictio would take two of its taps on different
 * buttons for a double tap. It has a person's pause come before each tap, other
 * than those of `tapAt`.
 */
export function pauseBeforeTaps() {
  window.addEventListener(
    "click",
    (event) => {
      // `tapAt` has set the time. Clicks from the keyboard have a count of 0.
      if (Object.hasOwn(event, "timeStamp") || event.detail === 0) return;
      setTime(event, PAUSE_MS);
    },
    // First to hear it, as this runs before dictio's own code is loaded.
    true,
  );
}

/**
 * Taps an element at a place, this many ms after the last tap. Unless given a
 * `detail`, the browser says that it's a first tap even when it isn't, as an
 * iPhone does.
 */
export function tapAt(
  element: Element,
  {
    x,
    after = PAUSE_MS,
    detail = 1,
  }: { x: number; after?: number; detail?: number },
) {
  const tap = new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    detail,
    clientX: x,
  });
  setTime(tap, after);
  act(() => element.dispatchEvent(tap));
}

function setTime(event: MouseEvent, after: number) {
  clock += after;
  Object.defineProperty(event, "timeStamp", { value: clock });
}
