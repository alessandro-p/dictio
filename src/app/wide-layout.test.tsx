import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { fakeDevice } from "@/test/device";
import { field, fillEntry, press, save, terms } from "@/test/entry-form";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

let changeDevice: ReturnType<typeof fakeDevice>;

beforeEach(() => {
  changeDevice = fakeDevice("light", { isWide: true });
});

const url = () => location.pathname + location.search;

const findButton = (name: string) => screen.findByRole("button", { name });

/** The one header that isn't a screen's own. */
function topBar() {
  const header = screen
    .getAllByRole("banner")
    .find((each) => !each.closest("main"));
  if (!header) throw new Error("No top bar");
  return within(header);
}

async function expectFocusOn(name: string) {
  const button = await findButton(name);
  await waitFor(() => expect(document.activeElement).toBe(button));
}

/** Goes on with Tab alone until this has focus, as someone without a mouse. */
async function tabTo(user: UserEvent, target: HTMLElement) {
  const controls = document.querySelectorAll("a, button, input, select").length;
  for (let presses = 0; presses < controls; presses++) {
    await user.tab();
    if (document.activeElement === target) return;
  }
  throw new Error("Tab never gets there");
}

/** Presses the grey around the open form. */
async function pressOutside(user: UserEvent) {
  // Nothing a person reads or a role tells of a backdrop.
  const backdrop = document.querySelector("[data-slot=sheet-overlay]");
  if (!backdrop) throw new Error("Nothing outside the form");
  await user.click(backdrop);
}

test("the top bar leads home, to search and to Settings", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByRole("heading", { level: 1, name: "Trip to Rome" });

  await user.click(topBar().getByRole("link", { name: "Settings" }));
  await screen.findByRole("heading", { level: 1, name: "Settings" });
  await expectNoAxeViolations();

  await user.click(
    topBar().getByRole("link", { name: "Search every glossary" }),
  );
  await screen.findByRole("heading", {
    level: 1,
    name: "Search every glossary",
  });
  await expectNoAxeViolations();

  await user.click(topBar().getByRole("link", { name: "dictio" }));
  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(url()).toBe("/");
});

test("training has no top bar", async () => {
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/train?id=${id}`);

  await findButton("Show translations");
  expect(
    screen.queryByRole("link", { name: "Search every glossary" }),
  ).toBeNull();
});

test("home has buttons for a new glossary and a new entry in place of +", async () => {
  await saveGlossary([]);
  await openRoute("/");

  const list = within(
    await screen.findByRole("region", { name: "Your glossaries" }),
  );
  expect(
    list.getAllByRole("button").map(({ textContent }) => textContent),
  ).toEqual(["New glossary", "New entry", "Train"]);
  expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
  await expectNoAxeViolations();
});

test("without glossaries, home's welcome has the button for the first one", async () => {
  const user = userEvent.setup();
  await openRoute("/");

  await screen.findByRole("heading", { name: "Welcome to dictio" });
  expect(screen.queryByText(/\+/)).toBeNull();
  await expectNoAxeViolations();
  await press(user, "New glossary");
  await screen.findByRole("dialog", { name: "New glossary" });
  await user.keyboard("{Escape}");
  await expectFocusOn("New glossary");
});

test("a glossary has Train and New entry together, in place of +", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByText("No entries yet");

  expect(screen.queryByText(/\+/)).toBeNull();
  expect(screen.getAllByRole("button", { name: "New entry" })).toHaveLength(1);
  expect(
    screen
      .getByRole("button", { name: "Train Trip to Rome" })
      .parentElement?.contains(
        screen.getByRole("button", { name: "New entry" }),
      ),
  ).toBe(true);
  await expectNoAxeViolations();

  await press(user, "New entry");
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, { term: "casa", translations: ["house"] });
  await save(user);
  await waitFor(() => expect(terms()).toEqual(["casa"]));
  await expectFocusOn("New entry");
});

test.each([
  { at: "home", button: "New glossary", sheet: "new-glossary" },
  { at: "home", button: "New entry", sheet: "new-entry" },
  { at: "a glossary", button: "New entry", sheet: "new-entry" },
  { at: "a glossary", button: "Glossary settings", sheet: "glossary-settings" },
])(
  "at $at, $button opens a form that Escape and a click outside close",
  async ({ at, button, sheet }) => {
    const user = userEvent.setup();
    const id = await saveGlossary([]);
    const screenUrl = at === "home" ? "/" : `/glossary?id=${id}`;
    await openRoute(screenUrl);
    await findButton(button);

    for (const close of [
      () => user.keyboard("{Escape}"),
      () => pressOutside(user),
    ]) {
      await press(user, button);
      await screen.findByRole("dialog", { name: button });
      expect(new URLSearchParams(location.search).get("sheet")).toBe(sheet);

      await close();

      await findButton(button);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(url()).toBe(screenUrl);
      // Forward finds the entry that was left, so nothing was added after it.
      history.forward();
      await screen.findByRole("dialog", { name: button });
      history.back();
      await findButton(button);
    }
  },
);

// Opened by its URL, a form has nothing that had focus to go back to.
test.each([
  { button: "New glossary", sheet: "new-glossary" },
  { button: "New entry", sheet: "new-entry" },
])(
  "on home with glossaries, closing the $button form leaves focus on its button",
  async ({ button, sheet }) => {
    const user = userEvent.setup();
    await saveGlossary([]);
    await openRoute(`/?sheet=${sheet}`);
    await screen.findByRole("dialog", { name: button });

    await user.keyboard("{Escape}");

    await expectFocusOn(button);
  },
);

test("a form keeps what was typed when the window gets narrow or wide", async () => {
  const user = userEvent.setup();
  await saveGlossary([]);
  await openRoute("/");
  await findButton("New entry");
  await press(user, "New entry");
  await screen.findByRole("dialog", { name: "New entry" });
  await fillEntry(user, { term: "casa" });

  changeDevice({ isWide: false });
  expect(field("Term").value).toBe("casa");
  changeDevice({ isWide: true });
  expect(field("Term").value).toBe("casa");

  // Focus returns to what is there by then.
  changeDevice({ isWide: false });
  await user.keyboard("{Escape}");
  await expectFocusOn("Add");
});

test.each([
  { at: "home", open: () => "/" },
  { at: "a glossary", open: (id: string) => `/glossary?id=${id}` },
  { at: "Settings", open: () => "/settings" },
])("search opens from $at with Tab and Enter alone", async ({ open }) => {
  const user = userEvent.setup();
  await openRoute(open(await saveGlossary([{ term: "casa" }])));

  await screen.findByRole("heading", { level: 1 });
  await tabTo(
    user,
    topBar().getByRole("link", { name: "Search every glossary" }),
  );
  await user.keyboard("{Enter}");

  const search = await screen.findByRole<HTMLInputElement>("searchbox", {
    name: "Search every glossary",
  });
  await waitFor(() => expect(document.activeElement).toBe(search));
  expect(search.value).toBe("");
  expect(url()).toBe("/search");
});

test.each([
  { at: "home", open: () => "/" },
  { at: "a glossary", open: (id: string) => `/glossary?id=${id}` },
])(
  "New entry opens from $at with Tab and Enter alone, and closing it returns focus to its button",
  async ({ open }) => {
    const user = userEvent.setup();
    const screenUrl = open(await saveGlossary([{ term: "casa" }]));
    await openRoute(screenUrl);

    await tabTo(user, await findButton("New entry"));
    await user.keyboard("{Enter}");

    const dialog = await screen.findByRole("dialog", { name: "New entry" });
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );
    await user.keyboard("{Escape}");
    await expectFocusOn("New entry");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(url()).toBe(screenUrl);
  },
);

// A single key that acts would need a setting to turn it off (WCAG 2.1.4).
describe.each(["/", "n"])("pressing %s does nothing", (key) => {
  test.each([
    {
      at: "home",
      open: () => "/",
      focused: { role: "button", name: "New entry" },
    },
    {
      at: "a glossary",
      open: (id: string) => `/glossary?id=${id}`,
      focused: { role: "button", name: "Edit casa" },
    },
    {
      at: "search",
      open: () => "/search",
      focused: { role: "link", name: "Back to your glossaries" },
    },
    {
      at: "Settings",
      open: () => "/settings",
      focused: { role: "link", name: "Back to your glossaries" },
    },
    {
      at: "training",
      open: (id: string) => `/train?id=${id}`,
      focused: { role: "button", name: "Show translations" },
    },
  ])("on $at", async ({ open, focused }) => {
    const user = userEvent.setup();
    const screenUrl = open(await saveGlossary([{ term: "casa" }]));
    await openRoute(screenUrl);
    const control = await screen.findByRole(focused.role, {
      name: focused.name,
    });
    act(() => control.focus());

    await user.keyboard(key);

    expect(url()).toBe(screenUrl);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});
