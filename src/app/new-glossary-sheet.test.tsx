import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dexie } from "dexie";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  addGlossary,
  fillNewGlossary,
  openNewGlossary,
} from "@/test/new-glossary";
import { openRoute } from "@/test/routes";

function plusButton() {
  return screen.findByRole("button", { name: "New glossary" });
}

/** The sheet has gone, and focus is back on the + button. */
async function expectClosedSheet() {
  const plus = await plusButton();
  expect(screen.queryByRole("dialog")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(plus));
}

test("the + button opens the sheet over home, in a history entry of its own", async () => {
  const user = userEvent.setup();
  await openRoute("/");
  const entries = history.length;

  const sheet = await openNewGlossary(user);

  expect(location.pathname + location.search).toBe("/?sheet=new-glossary");
  expect(history.length).toBe(entries + 1);
  await waitFor(() =>
    expect(sheet.contains(document.activeElement)).toBe(true),
  );
  await expectNoAxeViolations();
});

test.each([
  { way: "Back", close: () => Promise.resolve(history.back()) },
  { way: "Escape", close: () => userEvent.keyboard("{Escape}") },
  {
    way: "the close button",
    close: () => userEvent.click(screen.getByRole("button", { name: "Close" })),
  },
])("$way closes the sheet by leaving its history entry", async ({ close }) => {
  const user = userEvent.setup();
  await openRoute("/");
  await openNewGlossary(user);

  await close();

  await expectClosedSheet();
  expect(location.pathname + location.search).toBe("/");
  // Forward finds the entry that was left, so nothing was added after it.
  history.forward();
  await screen.findByRole("dialog", { name: "New glossary" });
});

test("a link with the parameter opens the sheet, and closing it stays on home", async () => {
  const user = userEvent.setup();
  // Where the person was before they followed the link.
  history.pushState(null, "", "/glossary");
  history.pushState(null, "", "/");
  await openRoute("/?sheet=new-glossary");
  await screen.findByRole("dialog", { name: "New glossary" });

  await user.click(screen.getByRole("button", { name: "Close" }));

  await expectClosedSheet();
  expect(location.pathname + location.search).toBe("/");
});

test("opening and closing a sheet keeps the URL's other parameters", async () => {
  const user = userEvent.setup();
  const url = "/?id=8c5b1b8e-6d0f-4a51-9d5e-0d9f1c0f7a11";
  await openRoute(`${url}&sheet=new-glossary`);

  // Opened by the link, the sheet closes by rewriting its history entry.
  await user.click(await screen.findByRole("button", { name: "Close" }));
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(url);

  // Opened by +, it gets an entry of its own, which closing leaves.
  await openNewGlossary(user);
  expect(location.pathname + location.search).toBe(`${url}&sheet=new-glossary`);
  await user.click(screen.getByRole("button", { name: "Close" }));
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe(url);
});

test("a link to a sheet dictio doesn't have shows home", async () => {
  await openRoute("/?sheet=no-such-sheet");

  await plusButton();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("tapping + twice opens one sheet, and one Back closes it", async () => {
  await openRoute("/");
  const plus = await plusButton();

  fireEvent.click(plus);
  fireEvent.click(plus);
  await screen.findByRole("dialog", { name: "New glossary" });
  history.back();

  await expectClosedSheet();
});

const tripToRome = {
  name: "Trip to Rome",
  first: "Italian",
  destination: "English",
};

test("saving opens the new glossary, and Back from it goes home without the sheet", async () => {
  const user = userEvent.setup();
  await openRoute("/");

  await addGlossary(user, tripToRome);

  expect(
    await screen.findByRole("heading", { level: 1, name: "Trip to Rome" }),
  ).toBeTruthy();
  expect(screen.getByText("Italian → English")).toBeTruthy();
  expect(screen.getByText("0 entries")).toBeTruthy();
  expect(screen.getByText("No entries yet")).toBeTruthy();
  expect(location.pathname).toBe("/glossary");
  expect(location.search).toMatch(
    /^\?id=[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  await expectNoAxeViolations();

  history.back();
  expect(
    await screen.findByRole("link", { name: "Trip to Rome" }),
  ).toBeTruthy();
  expect(location.pathname + location.search).toBe("/");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a save that finishes after its sheet was closed leaves home and the next sheet alone", async () => {
  const user = userEvent.setup();
  await openRoute("/");
  await openNewGlossary(user);
  await fillNewGlossary(user, tripToRome);
  const finishOtherWrite = await keepDatabaseBusy();

  await user.click(screen.getByRole("button", { name: "Create glossary" }));
  await user.keyboard("{Escape}");
  await expectClosedSheet();
  expect(location.pathname + location.search).toBe("/");
  await openNewGlossary(user);
  await user.type(screen.getByLabelText("Name"), "Verbs");
  finishOtherWrite();

  // Hidden behind the sheet, home lists the glossary once it is saved.
  await screen.findByRole("link", { name: "Trip to Rome", hidden: true });
  expect(location.pathname + location.search).toBe("/?sheet=new-glossary");
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Verbs");
});

/** Another tab writing to the database, which makes other writes wait. */
async function keepDatabaseBusy() {
  const otherTab = new Dexie("dictio");
  await otherTab.open();
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  await new Promise<void>((resolve) => {
    void otherTab
      .transaction("rw", "glossaries", async () => {
        await otherTab.table("glossaries").count();
        resolve();
        await Dexie.waitFor(finished);
      })
      .then(() => otherTab.close());
  });
  return finish;
}
