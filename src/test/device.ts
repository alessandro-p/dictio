import { act } from "@testing-library/react";
import { vi } from "vitest";

/**
 * jsdom has no media queries. This stands in for a device in light or dark
 * mode, and answers no to any other query. Returns how to switch its mode.
 */
export function fakeDevice(mode: "light" | "dark") {
  let current = mode;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query === `(prefers-color-scheme: ${current})`;
    },
    addEventListener: (_: "change", listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: "change", listener: () => void) =>
      listeners.delete(listener),
  }));
  return (next: "light" | "dark") =>
    act(() => {
      current = next;
      listeners.forEach((listener) => listener());
    });
}
