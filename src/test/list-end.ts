import { act, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";

const endObservers = new Set<FakeIntersectionObserver>();
let isEndNear = false;

/**
 * jsdom has no layout, and so no IntersectionObserver. This one reports whether
 * the end of the list is near on observing it, as browsers do, and then again
 * when a test scrolls.
 */
class FakeIntersectionObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}

  observe() {
    endObservers.add(this);
    queueMicrotask(() => act(() => this.report()));
  }

  unobserve() {}

  disconnect() {
    endObservers.delete(this);
  }

  report() {
    if (!endObservers.has(this)) return;
    this.callback(
      [{ isIntersecting: isEndNear } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

/** For `beforeEach`, in tests with more entries than a list first shows. */
export function fakeListEnd() {
  endObservers.clear();
  isEndNear = false;
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
}

/** Has the end of the list stay near however many cards come, as on a tall screen. */
export function keepListEndNear() {
  isEndNear = true;
}

/** Scrolls near the end of the list, which more cards then push away again. */
export async function scrollNearBottom() {
  // The cards are on screen a moment before their end is observed.
  await waitFor(() => expect(endObservers.size).toBe(1));
  isEndNear = true;
  act(() => {
    endObservers.forEach((observer) => observer.report());
    isEndNear = false;
  });
}
