import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Activity } from "react";
import { expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

async function openHome() {
  const { HomeGlossaries } = await import("./home-glossaries");
  const page = render(
    <main>
      <HomeGlossaries />
    </main>,
  );
  await screen.findByRole("form", { name: "New glossary" });
  await expectNoAxeViolations();
  return page;
}

/** Another tab: the storage module again, with a database connection of its own. */
async function openAnotherTab() {
  vi.resetModules();
  return import("@/lib/storage");
}

function glossaryNames() {
  return screen
    .queryAllByRole("listitem")
    .map((card) => within(card).getByRole("heading").textContent);
}

type FormValues = { name?: string; first?: string; destination?: string };

async function fillNewGlossary(user: UserEvent, values: FormValues) {
  const name = screen.getByLabelText("Name");
  await user.clear(name);
  if (values.name) await user.type(name, values.name);
  if (values.first)
    await user.selectOptions(
      screen.getByLabelText("First language"),
      values.first,
    );
  if (values.destination)
    await user.selectOptions(
      screen.getByLabelText("Destination language"),
      values.destination,
    );
}

async function submitNewGlossary(user: UserEvent, values: FormValues) {
  await fillNewGlossary(user, values);
  await user.click(screen.getByRole("button", { name: "Create glossary" }));
}

test("a person creates a glossary and sees it on home", async () => {
  const user = userEvent.setup();
  await openHome();
  expect(screen.getByText("No glossaries yet.")).toBeTruthy();

  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });

  const card = await screen.findByRole("listitem");
  expect(screen.queryByText("No glossaries yet.")).toBeNull();
  expect(within(card).getByText("Trip to Rome")).toBeTruthy();
  expect(within(card).getByText("Italian → English")).toBeTruthy();
  await expectNoAxeViolations();
});

test("the language pickers list every language by English name, none preselected", async () => {
  await openHome();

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

  await submitNewGlossary(user, {});

  expect(await describedBy("Name")).toBe("Enter a name.");
  expect(await describedBy("First language")).toBe("Choose a first language.");
  expect(await describedBy("Destination language")).toBe(
    "Choose a destination language.",
  );
  expect(screen.queryByRole("listitem")).toBeNull();
  await expectNoAxeViolations();
});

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

  await submitNewGlossary(user, {
    name: "a".repeat(81),
    first: "Italian",
    destination: "English",
  });
  expect(await describedBy("Name")).toBe("Use 80 characters or fewer.");
  expect(glossaryNames()).toEqual([]);

  await submitNewGlossary(user, { name: ` ${"a".repeat(80)} ` });
  await waitFor(() => expect(glossaryNames()).toEqual(["a".repeat(80)]));
});

test("a name already used is refused, ignoring case and surrounding spaces", async () => {
  const user = userEvent.setup();
  await openHome();
  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });
  await screen.findByRole("listitem");

  await submitNewGlossary(user, {
    name: "  TRIP to rome ",
    first: "French",
    destination: "German",
  });

  expect(await describedBy("Name")).toBe(
    "You already have a glossary with this name.",
  );
  expect(glossaryNames()).toEqual(["Trip to Rome"]);
});

test("a glossary needs two different languages", async () => {
  const user = userEvent.setup();
  await openHome();

  await submitNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "Italian",
  });

  expect(await describedBy("Destination language")).toBe(
    "Choose a different language from the first.",
  );
  expect(glossaryNames()).toEqual([]);
});

test("a failed save keeps what was typed and says so", async () => {
  const user = userEvent.setup();
  await openHome();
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
    await submitNewGlossary(user, {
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
  await screen.findByRole("form", { name: "New glossary" });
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
  await fillNewGlossary(user, {
    name: "Trip to Rome",
    first: "Italian",
    destination: "English",
  });

  const create = screen.getByRole("button", { name: "Create glossary" });
  fireEvent.click(create);
  fireEvent.click(create);

  await waitFor(() => expect(glossaryNames()).toEqual(["Trip to Rome"]));
  expect(screen.queryByRole("alert")).toBeNull();
});
