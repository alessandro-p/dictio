import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { openRoute } from "@/test/routes";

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

beforeEach(() => {
  endObservers.clear();
  isEndNear = false;
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

/** Scrolls near the end of the list, which more cards then push away again. */
async function scrollNearBottom() {
  // The cards are on screen a moment before their end is observed.
  await waitFor(() => expect(endObservers.size).toBe(1));
  isEndNear = true;
  act(() => {
    endObservers.forEach((observer) => observer.report());
    isEndNear = false;
  });
}

async function createGlossary(
  entryCount: number,
  { name = "My glossary", termAt = numberedTerm } = {},
) {
  const storage = await import("@/lib/storage");
  const created = await storage.createGlossary({
    name,
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!created.ok) throw new Error(created.error);
  for (let entry = 1; entry <= entryCount; entry++) {
    const saved = await storage.saveEntry({
      glossaryId: created.id,
      term: termAt(entry),
      translations: ["translation"],
      exampleSentences: [],
      note: "",
      tags: [],
    });
    if (!saved.ok) throw new Error(saved.error);
  }
  return created.id;
}

/** "term 001", "term 002"… so that they sort as they count. */
function numberedTerm(position: number) {
  return `term ${String(position).padStart(3, "0")}`;
}

function terms() {
  return screen
    .queryAllByRole("listitem")
    .map((card) => within(card).getByRole("heading").textContent);
}

function firstTerms(count: number) {
  return Array.from({ length: count }, (_, index) => numberedTerm(index + 1));
}

test("a large glossary shows 50 entries, and 50 more each time the person nears the bottom", async () => {
  const id = await createGlossary(120);
  await openRoute(`/glossary?id=${id}`);

  await screen.findByText("120 entries");
  await waitFor(() => expect(terms()).toEqual(firstTerms(50)));
  await expectNoAxeViolations();

  await scrollNearBottom();
  expect(terms()).toEqual(firstTerms(100));

  await scrollNearBottom();
  expect(terms()).toEqual(firstTerms(120));
});

test("entries keep coming while the bottom stays near, as on a tall screen", async () => {
  const id = await createGlossary(120);
  isEndNear = true;

  await openRoute(`/glossary?id=${id}`);

  await waitFor(() => expect(terms()).toEqual(firstTerms(120)));
});

test("opening and closing a sheet keeps the entries already shown", async () => {
  const user = userEvent.setup();
  const id = await createGlossary(120);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByText("120 entries");
  await scrollNearBottom();
  expect(terms()).toEqual(firstTerms(100));

  await user.click(screen.getByRole("button", { name: "New entry" }));
  await screen.findByRole("dialog", { name: "New entry" });
  await user.keyboard("{Escape}");

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(terms()).toEqual(firstTerms(100));
});

test("a glossary lists only its own entries", async () => {
  const verbs = await createGlossary(2, {
    name: "Verbs",
    termAt: (position) => `verb ${position}`,
  });
  const nouns = await createGlossary(1, {
    name: "Nouns",
    termAt: (position) => `noun ${position}`,
  });

  const page = await openRoute(`/glossary?id=${verbs}`);
  await waitFor(() => expect(terms()).toEqual(["verb 1", "verb 2"]));
  page.unmount();

  await openRoute(`/glossary?id=${nouns}`);
  await waitFor(() => expect(terms()).toEqual(["noun 1"]));
});

test("closing the edit form of an entry that has no card yet gives + focus", async () => {
  const user = userEvent.setup();
  const id = await createGlossary(60);
  const { Dexie } = await import("dexie");
  const otherTab = await new Dexie("dictio").open();
  const entry = await otherTab
    .table("entries")
    .filter(({ term }) => term === numberedTerm(60))
    .first();
  otherTab.close();
  await openRoute(`/glossary?id=${id}&sheet=edit&entry=${entry.id}`);
  await screen.findByRole("dialog", { name: "Edit entry" });

  await user.keyboard("{Escape}");

  const plus = await screen.findByRole("button", { name: "New entry" });
  await waitFor(() => expect(document.activeElement).toBe(plus));
  expect(terms()).toEqual(firstTerms(50));
});
