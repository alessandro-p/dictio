import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";
import { fakeReducedMotion } from "@/test/training";

beforeEach(() => fakeReducedMotion(false));

const url = () => location.pathname + location.search;

async function addCasa(glossaryId: string) {
  const { saveEntry } = await import("@/lib/storage");
  await act(() =>
    saveEntry({
      glossaryId,
      term: "casa",
      translations: ["house"],
      exampleSentences: [],
      note: "",
      tags: [],
    }),
  );
}

test("Train on a home card starts training on that glossary", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "mela" }], "Fruit");
  const id = await saveGlossary([{ term: "casa" }], "Trip to Rome");
  await openRoute("/");

  await user.click(
    await screen.findByRole("link", { name: "Train Trip to Rome" }),
  );

  expect(url()).toBe(`/train?id=${id}`);
  expect(await screen.findByRole("heading", { name: "casa" })).toBeTruthy();
});

test("Train on the glossary screen starts training on it", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/glossary?id=${id}`);

  await user.click(
    await screen.findByRole("link", { name: "Train Trip to Rome" }),
  );

  expect(url()).toBe(`/train?id=${id}`);
  expect(await screen.findByRole("heading", { name: "casa" })).toBeTruthy();
});

test("an empty glossary's Train is disabled until it has an entry", async () => {
  const id = await saveGlossary([]);
  const name = "Train Trip to Rome";

  const home = await openRoute("/");
  const onHome = await screen.findByRole<HTMLButtonElement>("button", { name });
  expect(onHome.disabled).toBe(true);
  expect(screen.queryByRole("link", { name })).toBeNull();
  await expectNoAxeViolations();
  home.unmount();

  await openRoute(`/glossary?id=${id}`);
  const inGlossary = await screen.findByRole<HTMLButtonElement>("button", {
    name,
  });
  expect(inGlossary.disabled).toBe(true);
  expect(screen.queryByRole("link", { name })).toBeNull();

  await addCasa(id);
  expect(await screen.findByRole("link", { name })).toBeTruthy();
});

test("training on an empty glossary says it can't start", async () => {
  const id = await saveGlossary([]);

  await openRoute(`/train?id=${id}`);

  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "Training can't start",
    }),
  ).toBeTruthy();
  const main = within(screen.getByRole("main"));
  expect(main.getByText(/no entries yet/)).toBeTruthy();
  expect(main.queryByRole("button")).toBeNull();
  expect(
    main.getByRole("link", { name: "Go to the glossary" }).getAttribute("href"),
  ).toBe(`/glossary?id=${id}`);
  await expectNoAxeViolations();

  // It was only waiting for an entry, which another tab can add.
  await addCasa(id);
  expect(await screen.findByRole("heading", { name: "casa" })).toBeTruthy();
});

test.each([
  {
    link: "for a glossary that isn't in this browser",
    url: "/train?id=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11",
  },
  { link: "without an id", url: "/train" },
])("a training link $link explains why nothing is there", async ({ url }) => {
  await saveGlossary([{ term: "casa" }]);

  await openRoute(url);

  await waitFor(() =>
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "This glossary isn't here",
    ),
  );
  expect(
    screen
      .getByRole("link", { name: "Go to your glossaries" })
      .getAttribute("href"),
  ).toBe("/");
  await expectNoAxeViolations();
});
