import { act, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { openRoute } from "@/test/routes";
import { seedDatabase } from "@/test/seed-database";

const languages = { firstLanguage: "it", destinationLanguage: "en" };

async function createGlossary(name: string) {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({ name, ...languages });
  if (!created.ok) throw new Error(created.error);
  return created.id;
}

test("a glossary's link opens it, with a way back to home", async () => {
  const id = await createGlossary("Trip to Rome");

  await openRoute(`/glossary?id=${id}`);

  expect(
    await screen.findByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeTruthy();
  expect(screen.getByText("Italian → English")).toBeTruthy();
  expect(screen.getByText("0 entries")).toBeTruthy();
  expect(screen.getByText("No entries yet")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Back to your glossaries" })
      .getAttribute("href"),
  ).toBe("/");
  await expectNoAxeViolations();
});

test.each([
  {
    link: "of a glossary that isn't in this browser",
    url: "/glossary?id=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11",
  },
  { link: "with something that isn't an id", url: "/glossary?id=nonsense" },
  { link: "without an id", url: "/glossary" },
])("a link $link explains why nothing is there", async ({ url }) => {
  await createGlossary("Trip to Rome");

  await openRoute(url);

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "This glossary isn't here",
    }),
  ).toBeTruthy();
  expect(
    screen.getByText(
      "Glossaries live only in the browser that created them. This one may have been deleted, or made in another browser.",
    ),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Go to your glossaries" })
      .getAttribute("href"),
  ).toBe("/");
  await expectNoAxeViolations();
});

// Cache Components keeps the route mounted, so one glossary's link can follow
// another's in the same component.
test("another glossary's link never shows the first one's name", async () => {
  const rome = await createGlossary("Trip to Rome");
  const verbs = await createGlossary("Verbs");
  await openRoute(`/glossary?id=${rome}`);
  await screen.findByRole("heading", { name: "Trip to Rome" });

  act(() => history.pushState(null, "", `/glossary?id=${verbs}`));

  expect(screen.queryByRole("heading", { name: "Trip to Rome" })).toBeNull();
  expect(await screen.findByRole("heading", { name: "Verbs" })).toBeTruthy();
});

test("the entry count is of the glossary's own entries", async () => {
  const id = "8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11";
  await seedDatabase(10, (database) => {
    const glossaries = database.createObjectStore("glossaries", {
      keyPath: "id",
    });
    glossaries.createIndex("nameKey", "nameKey", { unique: true });
    glossaries.add({
      ...languages,
      id,
      name: "Trip to Rome",
      nameKey: "trip to rome",
      tint: "coral",
    });
    const entries = database.createObjectStore("entries", { keyPath: "id" });
    entries.createIndex("glossaryId", "glossaryId");
    const text = { term: "casa", translations: ["house"] };
    entries.add({ id: "1", glossaryId: id, ...text });
    entries.add({ id: "2", glossaryId: "another", ...text });
  });

  const page = await openRoute(`/glossary?id=${id}`);
  expect(await screen.findByText("1 entry")).toBeTruthy();
  expect(screen.queryByText("No entries yet")).toBeNull();
  page.unmount();

  await openRoute("/");
  expect(await screen.findByText("1 entry")).toBeTruthy();
});
