import "client-only";

/**
 * For a press that moves what is under the finger, or that mustn't be made
 * twice: the second tap of a double tap then goes nowhere, whatever it lands
 * on. To be called from the press's click handler.
 */
export function ignoreSecondTap() {
  // On the way down from the window, before React or a link can hear it.
  function stop(event: MouseEvent) {
    // The browser counts the clicks of a double tap. 1 or 0 starts afresh.
    if (event.detail > 1) {
      event.preventDefault();
      event.stopPropagation();
    } else {
      window.removeEventListener("click", stop, true);
    }
  }
  window.addEventListener("click", stop, true);
}
