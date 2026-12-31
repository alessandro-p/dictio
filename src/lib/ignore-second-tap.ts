import "client-only";

/**
 * Longer than between the taps of a double tap, and shorter than between taps
 * that are meant. A slower double click is left to the browser's count.
 */
const DOUBLE_TAP_MS = 350;
/** Less than the 44px between the middles of the smallest buttons. */
const SAME_SPOT_PX = 40;

/** The last click of a mouse or finger, on anything, that counted. */
let lastTap: { time: number; x: number; y: number } | undefined;
/** The last click, if it was the second of a double tap, or a later one. */
let secondTap: MouseEvent | undefined;
/** Whether the double tap under way began with a press that acts once. */
let isActedOn = false;

/**
 * Tells a second tap by the browser's count, or by its time and place. `detail`
 * counts the clicks of a double click, however slow the system lets one be, but
 * WebKit's source has it at 1 for every tap on an iPhone.
 */
function followTap(event: MouseEvent) {
  // From the keyboard. Each one counts, and a tap after it starts afresh.
  if (event.detail === 0) {
    lastTap = undefined;
    return;
  }
  const { timeStamp: time, clientX: x, clientY: y } = event;
  const isSecond =
    event.detail > 1 ||
    (lastTap !== undefined &&
      time - lastTap.time <= DOUBLE_TAP_MS &&
      Math.hypot(x - lastTap.x, y - lastTap.y) < SAME_SPOT_PX);
  secondTap = isSecond ? event : undefined;
  if (!isSecond) {
    // Not an ignored one, which would put off the next that counts.
    lastTap = { time, x, y };
    isActedOn = false;
  } else if (isActedOn) {
    event.preventDefault();
    event.stopPropagation();
  }
}

// Every click, as a double tap can begin on something else: closing the Undo bar
// can leave a Delete button under the finger. On the way down from the window,
// before React or a link can hear it.
if (typeof window !== "undefined") {
  window.addEventListener("click", followTap, true);
}

/**
 * Whether an event is the second tap of a double tap, or a later one, for what
 * is only told of a click, such as a dialog about a press outside it.
 */
export function isSecondTap(event: Event) {
  return event === secondTap;
}

/**
 * A click handler for a press that moves what is under the finger, or that
 * mustn't be made twice. The second tap of a double tap doesn't make it, and
 * after it goes nowhere, whatever it lands on.
 */
export function ignoreSecondTap(act: () => void) {
  return (event: React.MouseEvent) => {
    if (event.nativeEvent === secondTap) return;
    isActedOn = true;
    act();
  };
}
