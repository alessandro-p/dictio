import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Dexie } from "dexie";
import { Activity } from "react";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  addGlossary,
  fillNewGlossary,
  findPlusButton,
  glossaryNames,
  openNewGlossary,
  submitNewGlossary,
} from "@/test/new-glossary";

async function openHome() {
  const { HomeGlossaries } = await import("./home-glossaries");
  const page = render(
    <main>
      <HomeGlossaries />
    </main>,
  );
  await findPlusButton();
  await expectNoAxeViolations();
  return page;
}

/** Another tab: the storage module again, with a database connection of its own. */
async function openAnotherTab() {
  vi.resetModules();
  return import("@/lib/storage");
}

const italianToEnglish = { first: "Italian", destination: "English" };

test("with no glossaries, home welcomes the person and points to +", async () => {
  const user = userEvent.setup();
  await openHome();

  expect(
    screen.getByRole("heading", { name: "Welcome to dictio" }),
  ).toBeTruthy();
  expect(screen.getByText(/tap \+/)).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Your glossaries" })).toBeNull();

  await addGlossary(user, { name: "Trip to Rome", ...italianToEnglish });

  await screen.findByRole("heading", { name: "Your glossaries" });
  expect(
    screen.queryByRole("heading", { name: "Welcome to dictio" }),
  ).toBeNull();
});

test("a card shows a glossary's name and languages, and links to it", async () => {
  await openHome();
  const { createGlossary } = await import("@/lib/storage");

  const created = await createGlossary({
    name: "Trip to Rome",
    firstLanguage: "it",
    destinationLanguage: "en",
  });

  const card = await screen.findByRole("listitem");
  expect(within(card).getByText("Italian → English")).toBeTruthy();
  expect(within(card).getByText("0 entries")).toBeTruthy();
  expect(
    within(card)
      .getByRole("link", { name: "Trip to Rome" })
      .getAttribute("href"),
  ).toBe(`/glossary?id=${created.ok && created.id}`);
  await expectNoAxeViolations();
});

test("each new glossary gets the tint fewest glossaries have", async () => {
  const user = userEvent.setup();
  await openHome();

  for (const name of ["1", "2", "3", "4", "5", "6", "7"]) {
    await addGlossary(user, { name, ...italianToEnglish });
    await waitFor(() => expect(glossaryNames()).toContain(name));
  }

  const tints = tintsOnHome();
  expect(tints.slice(0, 6).toSorted()).toEqual([
    "bg-tint-amber",
    "bg-tint-blue",
    "bg-tint-coral",
    "bg-tint-green",
    "bg-tint-pink",
    "bg-tint-violet",
  ]);
  expect(tints[6]).toBe(tints[0]);

  // With the third glossary gone, no glossary has its tint.
  const otherTab = new Dexie("dictio");
  await otherTab.open();
  await otherTab.table("glossaries").where({ nameKey: "3" }).delete();
  otherTab.close();
  await addGlossary(user, { name: "8", ...italianToEnglish });
  await waitFor(() => expect(glossaryNames()).toContain("8"));
  expect(tintsOnHome().at(-1)).toBe(tints[2]);
});

/** jsdom paints nothing, so the class stands for the colour a person sees. */
function tintsOnHome() {
  return screen
    .getAllByRole("listitem")
    .map((card) => /\bbg-tint-\w+/.exec(card.innerHTML)?.[0]);
}

test("the language pickers list every language by English name, none preselected", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);

  for (const label of ["First language", "Destination language"]) {
    const picker = screen.getByLabelText<HTMLSelectElement>(label);
    expect(picker.value).toBe("");
    const options = within(picker)
      .getAllByRole<HTMLOptionElement>("option")
      .filter((option) => option.value !== "")
      .map((option) => option.text);
    expect(options).toEqual([
      "Arabic",
      "Bulgarian",
      "Catalan",
      "Chinese (Simplified)",
      "Chinese (Traditional)",
      "Croatian",
      "Czech",
      "Danish",
      "Dutch",
      "English",
      "Esperanto",
      "Estonian",
      "Finnish",
      "French",
      "German",
      "Greek",
      "Hebrew",
      "Hindi",
      "Hungarian",
      "Indonesian",
      "Irish",
      "Italian",
      "Japanese",
      "Korean",
      "Latin",
      "Latvian",
      "Lithuanian",
      "Malay",
      "Maltese",
      "Norwegian",
      "Persian",
      "Polish",
      "Portuguese",
      "Romanian",
      "Russian",
      "Serbian",
      "Slovak",
      "Slovenian",
      "Spanish",
      "Swahili",
      "Swedish",
      "Thai",
      "Turkish",
      "Ukrainian",
      "Urdu",
      "Vietnamese",
    ]);
  }
});

test("submitting an empty form asks for the name and both languages, and saves nothing", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);

  await submitNewGlossary(user, {});

  expect(await describedBy("Name")).toBe("Enter a name.");
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));
  expect(await describedBy("First language")).toBe("Choose a first language.");
  expect(await describedBy("Destination language")).toBe(
    "Choose a destination language.",
  );
  await expectNoAxeViolations();
  await expectNothingSaved(user);
});

/** Closes the sheet, as home is hidden from everyone while one is open. */
async function expectNothingSaved(user: UserEvent) {
  await user.keyboard("{Escape}");
  expect(
    await screen.findByRole("heading", { name: "Welcome to dictio" }),
  ).toBeTruthy();
}

/** The error a screen reader reads out with the field, once it's marked invalid. */
async function describedBy(label: string) {
  await screen.findAllByRole("alert");
  const field = screen.getByLabelText(label);
  expect(field.getAttribute("aria-invalid")).toBe("true");
  const id = field.getAttribute("aria-describedby");
  return id && document.getElementById(id)?.textContent;
}

test("a name can be 80 characters long and no longer", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);

  await submitNewGlossary(user, {
    name: "a".repeat(81),
    first: "Italian",
    destination: "English",
  });
  expect(await describedBy("Name")).toBe("Use 80 characters or fewer.");

  await submitNewGlossary(user, { name: ` ${"a".repeat(80)} ` });
  await waitFor(() => expect(glossaryNames()).toEqual(["a".repeat(80)]));
});

test("a name already used is refused, ignoring case and surrounding spaces", async () => {
  const user = userEvent.setup();
  await openHome();
  await addGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });
  await screen.findByRole("listitem");

  await addGlossary(user, {
    name: "  TRIP to rome ",
    first: "French",
    destination: "German",
  });

  expect(await describedBy("Name")).toBe(
    "You already have a glossary with this name.",
  );
  expect(document.activeElement).toBe(screen.getByLabelText("Name"));
  await user.keyboard("{Escape}");
  await waitFor(() => expect(glossaryNames()).toEqual(["Trip to Rome"]));
});

test("a glossary needs two different languages", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);

  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "Italian",
  });

  expect(await describedBy("Destination language")).toBe(
    "Choose a different language from the first.",
  );
  await expectNothingSaved(user);
});

test("a failed save keeps what was typed and says so", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);
  vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });

  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't save. Your changes are still here. Try again.",
  );
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe(
    "Trip to Rome",
  );
  await expectNoAxeViolations();
});

test("glossaries are still there after a reload, alphabetical by name", async () => {
  const user = userEvent.setup();
  const page = await openHome();
  for (const name of ["Zurich", "école", "Dublin", "apples"]) {
    await addGlossary(user, {
      name,
      first: "Italian",
      destination: "English",
    });
    await waitFor(() => expect(glossaryNames()).toContain(name));
  }

  page.unmount();
  vi.resetModules();
  await openHome();

  expect(glossaryNames()).toEqual(["apples", "Dublin", "école", "Zurich"]);
});

test("a glossary created in one tab appears in another open tab", async () => {
  await openHome();

  const otherTab = await openAnotherTab();
  await otherTab.createGlossary({
    name: "From the other tab",
    firstLanguage: "it",
    destinationLanguage: "en",
  });

  await waitFor(() => expect(glossaryNames()).toEqual(["From the other tab"]));
});

// Cache Components keeps a visited route mounted inside a hidden <Activity>.
test("home stays live after its route is hidden and shown again", async () => {
  const { HomeGlossaries } = await import("./home-glossaries");
  const home = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <main>
        <HomeGlossaries />
      </main>
    </Activity>
  );
  const page = render(home("visible"));
  await screen.findByRole("button", { name: "New glossary" });
  const otherTab = await openAnotherTab();
  const languages = { firstLanguage: "it", destinationLanguage: "en" };

  page.rerender(home("hidden"));
  await act(() =>
    otherTab.createGlossary({ name: "Added while hidden", ...languages }),
  );
  expect(page.container.textContent).not.toContain("Added while hidden");

  page.rerender(home("visible"));
  await waitFor(() => expect(glossaryNames()).toEqual(["Added while hidden"]));

  await otherTab.createGlossary({ name: "Added once shown", ...languages });
  await waitFor(() =>
    expect(glossaryNames()).toEqual(["Added once shown", "Added while hidden"]),
  );
});

test("a save that can't even give the glossary an id says so", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);
  // As on a page served over plain HTTP, where browsers withhold randomUUID.
  vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
    throw new TypeError("crypto.randomUUID is not a function");
  });

  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Couldn't save. Your changes are still here. Try again.",
  );
});

test("tapping Create glossary again while it saves creates one glossary", async () => {
  const user = userEvent.setup();
  await openHome();
  await openNewGlossary(user);
  await fillNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });

  // Leaving for the glossary takes Next.js a moment, which this makes longer,
  // so that what a second save would say has time to show.
  const leave = vi.spyOn(history, "replaceState").mockImplementation(() => {});

  const create = screen.getByRole("button", { name: "Create glossary" });
  fireEvent.click(create);
  fireEvent.click(create);
  await waitFor(() => expect(leave).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 100));

  // A second save would find the name taken, by the first one.
  expect(screen.queryByRole("alert")).toBeNull();
  leave.mockRestore();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(glossaryNames()).toEqual(["Trip to Rome"]));
});
