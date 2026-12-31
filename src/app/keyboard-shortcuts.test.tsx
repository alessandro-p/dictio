import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";

import { fakeDevice } from "@/test/device";
import { field, press } from "@/test/entry-form";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

beforeEach(() => {
  fakeDevice("light", { isWide: true });
});

const url = () => location.pathname + location.search;

const searchField = () => screen.findByRole<HTMLInputElement>("searchbox");

const newEntry = () => screen.findByRole("dialog", { name: "New entry" });

/** Home, listing one glossary with one entry. Returns the glossary's id. */
async function openHome() {
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute("/");
  await screen.findByRole("heading", { name: "Your glossaries" });
  return id;
}

async function openGlossary() {
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByRole("heading", { name: "casa" });
  return `/glossary?id=${id}`;
}

test.each([
  { name: "home", open: openHome },
  { name: "a glossary", open: openGlossary },
  { name: "Settings", open: () => openRoute("/settings") },
])(
  "/ on $name opens search on every glossary, with its field focused and empty",
  async ({ open }) => {
    const user = userEvent.setup();
    await open();

    await user.keyboard("/");

    const search = await searchField();
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(search.getAttribute("aria-label")).toBe("Search every glossary");
    expect(search.value).toBe("");
    expect(url()).toBe("/search");
  },
);

test("/ on the search screen goes back to its field, and keeps the search", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  await openRoute("/search");
  await user.type(await searchField(), "casa");
  const edit = await screen.findByRole("button", { name: "Edit casa" });
  act(() => edit.focus());

  await user.keyboard("/");

  expect(document.activeElement).toBe(await searchField());
  expect((await searchField()).value).toBe("casa");
});

test("n on home opens New entry, and typing it doesn't fill the first field", async () => {
  const user = userEvent.setup();
  await openHome();

  await user.keyboard("n");

  const dialog = await newEntry();
  await waitFor(() =>
    expect(dialog.contains(document.activeElement)).toBe(true),
  );
  expect(url()).toBe("/?sheet=new-entry");
  expect(field("Term").value).toBe("");
});

test("n in a glossary opens New entry there, and closing it leaves the person where they were", async () => {
  const user = userEvent.setup();
  const glossaryUrl = await openGlossary();
  const edit = screen.getByRole("button", { name: "Edit casa" });
  act(() => edit.focus());

  await user.keyboard("n");

  await newEntry();
  expect(url()).toBe(`${glossaryUrl}&sheet=new-entry`);
  expect(screen.queryByLabelText("Glossary")).toBeNull();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(document.activeElement).toBe(edit));
  expect(url()).toBe(glossaryUrl);

  // The button that opens the form next gets focus back itself.
  await press(user, "New entry");
  await newEntry();
  await user.keyboard("{Escape}");
  const button = await screen.findByRole("button", { name: "New entry" });
  await waitFor(() => expect(document.activeElement).toBe(button));
});

test("n does nothing on home while there is no glossary for an entry", async () => {
  const user = userEvent.setup();
  await openRoute("/");
  await screen.findByRole("heading", { name: "Welcome to dictio" });

  await user.keyboard("n");

  expect(url()).toBe("/");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("/ and n are only text in a field", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  await openRoute("/search");

  await user.type(await searchField(), "n/n");

  expect((await searchField()).value).toBe("n/n");
  expect(url()).toBe("/search");
});

test("/ and n do nothing with a dialog open, even outside its fields", async () => {
  const user = userEvent.setup();
  const glossaryUrl = await openGlossary();
  await press(user, "Glossary settings");
  await screen.findByRole("dialog", { name: "Glossary settings" });
  act(() => screen.getByRole("button", { name: "Close" }).focus());

  await user.keyboard("/n");

  expect(url()).toBe(`${glossaryUrl}&sheet=glossary-settings`);
  await press(user, "Delete glossary");
  await screen.findByRole("alertdialog");
  await user.keyboard("/n");
  expect(url()).toBe(`${glossaryUrl}&sheet=glossary-settings`);
});

test("keys that belong to the browser, such as Ctrl+N, aren't shortcuts", async () => {
  const user = userEvent.setup();
  await openHome();

  await user.keyboard("{Control>}n/{/Control}{Meta>}n/{/Meta}{Alt>}n/{/Alt}");

  expect(url()).toBe("/");
});

// The repeats that come before the next screen does go to the one still there.
test("a key that is held is one press of a shortcut", async () => {
  await openHome();

  for (const key of ["/", "n"]) {
    fireEvent.keyDown(document.body, { key, repeat: true });
  }

  expect(url()).toBe("/");
});

test("/ and n don't interrupt training", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/train?id=${id}`);
  await screen.findByRole("button", { name: "Show translations" });

  await user.keyboard("/n");

  expect(url()).toBe(`/train?id=${id}`);
});

test("on a phone / and n do nothing", async () => {
  const user = userEvent.setup();
  fakeDevice("light");
  await openHome();

  await user.keyboard("/n");

  expect(url()).toBe("/");
});
