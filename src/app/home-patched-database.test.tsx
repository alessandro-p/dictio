import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { seedDatabase } from "@/test/seed-database";

// A file of its own: Dexie's query cache outlives vi.resetModules, so after
// another test home would list that test's glossaries, not the ones seeded here.

/** This code's schema, at a version Dexie has added a unit to. */
function createPatchedDatabase() {
  return seedDatabase(11, (database) => {
    const store = database.createObjectStore("glossaries", { keyPath: "id" });
    store.createIndex("nameKey", "nameKey", { unique: true });
    store.add({
      id: "patched",
      name: "Trip to Rome",
      nameKey: "trip to rome",
      firstLanguage: "it",
      destinationLanguage: "en",
    });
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
