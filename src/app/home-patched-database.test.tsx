import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

// A file of its own: Dexie's query cache outlives vi.resetModules, so after
// another test home would list that test's glossaries, not the ones seeded here.

/** This code's schema, at a version Dexie has added a unit to. */
function createPatchedDatabase() {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("dictio", 11);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("glossaries", {
        keyPath: "id",
      });
      store.createIndex("nameKey", "nameKey", { unique: true });
      store.add({
        id: "patched",
        name: "Trip to Rome",
        nameKey: "trip to rome",
        firstLanguage: "it",
        destinationLanguage: "en",
      });
    };
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
}

test("a database Dexie has added a unit to still opens", async () => {
  await createPatchedDatabase();
  const { HomeGlossaries } = await import("./home-glossaries");

  render(
    <main>
      <HomeGlossaries />
    </main>,
  );

  expect(
    await screen.findByRole("heading", { name: "Trip to Rome" }),
  ).toBeTruthy();
  await expectNoAxeViolations();
});
