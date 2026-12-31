import "fake-indexeddb/auto";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { fakeDevice } from "@/test/device";
import { announceUrlChanges } from "@/test/navigation";
import { pauseBeforeTaps } from "@/test/taps";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("next/link", () => import("@/test/link"));
announceUrlChanges();
pauseBeforeTaps();

// jsdom has no layout, so it has nothing to scroll and leaves this out.
Element.prototype.scrollIntoView = () => {};

beforeEach(() => {
  fakeDevice("light");
});

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");

  // Each test starts with an empty browser: no databases, and storage modules
  // that haven't opened a connection yet.
  vi.resetModules();
  for (const { name } of await indexedDB.databases()) {
    if (name) indexedDB.deleteDatabase(name);
  }
});
