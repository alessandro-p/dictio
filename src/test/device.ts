import { act } from "@testing-library/react";
import { vi } from "vitest";

type Device = {
  mode: "light" | "dark";
  /** Whether its screen is wide enough for the wide layout. */
  isWide: boolean;
};

/**
 * jsdom has no media queries. This stands in for a device in light or dark
 * mode, a phone unless told otherwise, and answers no to any other query.
 * Returns how to change it.
 */
export function fakeDevice(mode: "light" | "dark", { isWide = false } = {}) {
  let device: Device = { mode, isWide };
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return (
        query === `(prefers-color-scheme: ${device.mode})` ||
        (query === "(min-width: 48rem)" && device.isWide)
      );
    },
    addEventListener: (_: "change", listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: "change", listener: () => void) =>
      listeners.delete(listener),
  }));
  return (next: Partial<Device>) =>
    act(() => {
      device = { ...device, ...next };
      listeners.forEach((listener) => listener());
    });
}
