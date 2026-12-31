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
import { afterEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { keepDatabaseBusy } from "@/test/busy-database";
import { collectDownloads } from "@/test/downloads";
import { press } from "@/test/entry-form";
import {
  chooseFile,
  deviceFile,
  dictioFile,
  fileGlossary,
  findConfirmation,
  importFile,
  queryConfirmation,
} from "@/test/import";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";
import { tapAt } from "@/test/taps";
import { fakeReducedMotion } from "@/test/training";

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "storage");
});

/** Settings, with Your data loaded. */
async function openYourData() {
  const page = await openRoute("/settings");
  await screen.findByRole("button", { name: "Import" });
  return page;
}

const importButton = () => screen.getByRole("button", { name: "Import" });

/** Everything stored, as a file would have it. */
async function storedGlossaries() {
  const { buildExport } = await import("@/lib/storage");
  const built = await buildExport();
  if (!built.ok) throw new Error(built.error);
  return JSON.parse(built.text).glossaries as unknown;
}

const milan = fileGlossary({
  name: "Trip to Milan",
  tint: "pink",
  entries: [{ term: "duomo" }, { term: "tram" }],
});

test("importing an exported file after changing everything restores what was exported", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  await saveGlossary([], "Zurich");
  const rome = await saveGlossary(
    [
      { term: "mela", translations: ["apple"] },
      {
        term: "École",
        translations: ["school", "academy"],
        exampleSentences: ["Vado a scuola.", "A scuola!"],
        note: "Two\nlines",
        tags: ["places", "Basics"],
      },
    ],
    "Rome",
  );
  await openYourData();
  await press(user, "Export");
  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  const exported = (await downloads[0]?.text()) ?? "";
  const storage = await import("@/lib/storage");
  await storage.deleteGlossary(rome);
  await saveGlossary([{ term: "andare" }], "Verbs");

  await importFile(user, deviceFile(exported));

  await screen.findByText("Imported 2 glossaries and 2 entries.");
  await expectNoAxeViolations();
  await press(user, "Export");
  await vi.waitFor(() => expect(downloads).toHaveLength(2));
  expect(JSON.parse((await downloads[1]?.text()) ?? "")).toEqual(
    JSON.parse(exported),
  );
});

// Screen readers only announce changes to a live region they already know.
test("a finished import is announced", async () => {
  const user = userEvent.setup();
  await openYourData();
  const liveRegions = screen.getAllByRole("status");

  await importFile(user, deviceFile(dictioFile([milan])));

  const message = await screen.findByText("Imported 1 glossary and 2 entries.");
  expect(liveRegions).toContain(message);
});

test("an import keeps the settings, such as the last export", async () => {
  const user = userEvent.setup();
  const { recordExport } = await import("@/lib/storage");
  vi.setSystemTime(new Date(2026, 2, 17, 12));
  await recordExport("2026-03-05");
  await openYourData();

  await importFile(user, deviceFile(dictioFile([milan])));

  await screen.findByText("Imported 1 glossary and 2 entries.");
  expect(screen.getByText(/^Last export:/).textContent).toBe(
    "Last export: 12 days ago",
  );
});

test.each([
  {
    has: "glossaries",
    saved: { Rome: ["mela", "casa"], Verbs: ["andare"] },
    file: [milan],
    lost: "You will lose the 2 glossaries and 3 entries you have now. You can't undo this.",
    loaded: "“backup.json” has 1 glossary and 2 entries.",
  },
  {
    has: "one glossary and one entry",
    saved: { Rome: ["mela"] },
    file: [fileGlossary({ entries: [{ term: "casa" }] }), milan],
    lost: "You will lose the 1 glossary and 1 entry you have now. You can't undo this.",
    loaded: "“backup.json” has 2 glossaries and 3 entries.",
  },
  {
    has: "nothing, and neither does the file",
    saved: {},
    file: [],
    lost: "You have no glossaries to lose.",
    loaded: "“backup.json” has no glossaries.",
  },
])(
  "the confirmation says what will be lost and loaded: $has",
  async ({ saved, file, lost, loaded }) => {
    const user = userEvent.setup();
    for (const [name, terms] of Object.entries(saved)) {
      await saveGlossary(
        terms.map((term) => ({ term })),
        name,
      );
    }
    await openYourData();

    await chooseFile(user, deviceFile(dictioFile(file), "backup.json"));

    const confirmation = await findConfirmation();
    // Read out as it opens.
    const describedBy = confirmation.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toBe(
      lost + loaded,
    );
    // A stray Enter must not replace anything.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(confirmation).getByRole("button", { name: "Cancel" }),
      ),
    );
    await expectNoAxeViolations();
  },
);

test.each([
  { way: "Cancel", cancel: (user: UserEvent) => press(user, "Cancel") },
  { way: "Escape", cancel: (user: UserEvent) => user.keyboard("{Escape}") },
])(
  "$way changes nothing, and the same file can be chosen again",
  async ({ cancel }) => {
    const user = userEvent.setup();
    await saveGlossary([{ term: "casa" }]);
    const before = await storedGlossaries();
    await openYourData();
    const file = deviceFile(dictioFile([milan]));
    await chooseFile(user, file);
    await findConfirmation();

    await cancel(user);

    await waitFor(() => expect(queryConfirmation()).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(importButton()));
    expect(await storedGlossaries()).toEqual(before);
    await chooseFile(user, file);
    await findConfirmation();
  },
);

const alert = () => screen.queryByRole("alert")?.textContent;

const NOT_DICTIO =
  "This isn't a dictio file, or it's damaged. Nothing has changed.";
const INVALID =
  "This file has something dictio can't keep, such as a term that is there twice or a text that is too long. Nothing has changed.";
const NEWER =
  "This file is from a newer dictio. Reload dictio to update it, then import the file again. Nothing has changed.";

test.each([
  {
    file: "a malformed file",
    content: dictioFile([milan]).slice(0, -20),
    message: NOT_DICTIO,
  },
  {
    file: "a file saved again as Latin-1",
    content: Buffer.from(
      dictioFile([fileGlossary({ entries: [{ term: "perché" }] })]),
      "latin1",
    ),
    message: NOT_DICTIO,
  },
  {
    file: "another app's JSON",
    content: JSON.stringify({ version: 1, words: ["casa"] }),
    message: NOT_DICTIO,
  },
  {
    file: "a file from a newer dictio",
    content: dictioFile([milan], 2),
    message: NEWER,
  },
  {
    file: "a file with an unknown language",
    content: dictioFile([milan, fileGlossary({ firstLanguage: "tlh" })]),
    message: INVALID,
  },
  {
    file: "a file with a term twice",
    content: dictioFile([
      fileGlossary({ entries: [{ term: "Casa" }, { term: "casa " }] }),
    ]),
    message: INVALID,
  },
  {
    file: "a file with a too long term",
    content: dictioFile([
      fileGlossary({ entries: [{ term: "a".repeat(201) }] }),
    ]),
    message: INVALID,
  },
])(
  "$file is refused, changes nothing and can be chosen again",
  async ({ content, message }) => {
    const user = userEvent.setup();
    await saveGlossary([{ term: "casa" }]);
    const before = await storedGlossaries();
    await openYourData();
    const file = deviceFile(content);

    await chooseFile(user, file);

    await waitFor(() => expect(alert()).toBe(message));
    expect(queryConfirmation()).toBeNull();
    expect(await storedGlossaries()).toEqual(before);
    await expectNoAxeViolations();

    // Mended meanwhile, it is the same file to the browser.
    const mended = deviceFile(dictioFile([milan]));
    Object.assign(file, { arrayBuffer: () => mended.arrayBuffer() });
    await chooseFile(user, file);
    await findConfirmation();
    expect(screen.queryByText(message)).toBeNull();
  },
);

test("a file that can't be read says so, and changes nothing", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  const before = await storedGlossaries();
  await openYourData();
  // As when it has been moved or changed since it was chosen.
  const gone = Object.assign(deviceFile(""), {
    arrayBuffer: () =>
      Promise.reject(new DOMException("Gone", "NotFoundError")),
  });

  await chooseFile(user, gone);

  await waitFor(() =>
    expect(alert()).toBe("Couldn't read this file. Nothing has changed."),
  );
  expect(queryConfirmation()).toBeNull();
  expect(await storedGlossaries()).toEqual(before);
});

/** A file that takes until `finishReading` to be read. */
function slowFile(name: string) {
  let finishReading: (text: string) => void = () => {};
  const bytes = new Promise<ArrayBuffer>((resolve) => {
    finishReading = (text) => resolve(deviceFile(text).arrayBuffer());
  });
  const file = Object.assign(deviceFile("", name), {
    arrayBuffer: () => bytes,
  });
  return {
    file,
    finishReading: (read: string) => act(async () => finishReading(read)),
  };
}

/** What the open confirmation says will be lost and loaded. */
function description(confirmation: HTMLElement) {
  const id = confirmation.getAttribute("aria-describedby") ?? "";
  return document.getElementById(id)?.textContent;
}

test.each([
  { earlier: "a file to confirm", text: dictioFile([milan]) },
  { earlier: "a damaged file", text: "" },
])(
  "$earlier says nothing once another file has been chosen",
  async ({ text }) => {
    const user = userEvent.setup();
    await openYourData();
    const first = slowFile("first.json");
    const last = slowFile("last.json");
    await chooseFile(user, first.file);
    await chooseFile(user, last.file);

    await first.finishReading(text);

    expect(queryConfirmation()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    await last.finishReading(dictioFile([]));
    expect(description(await findConfirmation())).toContain("“last.json”");
  },
);

test("a slow file doesn't change the confirmation of one chosen after it", async () => {
  const user = userEvent.setup();
  await openYourData();
  const first = slowFile("first.json");
  await chooseFile(user, first.file);
  await chooseFile(user, deviceFile(dictioFile([]), "last.json"));
  const confirmation = await findConfirmation();

  await first.finishReading(dictioFile([milan]));

  expect(description(confirmation)).toContain("“last.json” has no glossaries.");
});

test("a file that starts with a byte order mark can be imported", async () => {
  const user = userEvent.setup();
  await openYourData();

  await chooseFile(user, deviceFile(`\uFEFF${dictioFile([milan])}`));

  await findConfirmation();
});

test("an import that fails halfway changes nothing, and trying again works", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  const before = await storedGlossaries();
  await openYourData();
  const add = IDBObjectStore.prototype.add;
  const fullDisk = vi
    .spyOn(IDBObjectStore.prototype, "add")
    .mockImplementation(function (this: IDBObjectStore, value, key) {
      // The old records are gone by now, and the new glossary is in.
      if (value.term === "tram") {
        throw new DOMException("The disk is full", "QuotaExceededError");
      }
      return add.call(this, value, key);
    });

  await importFile(user, deviceFile(dictioFile([milan])));

  await waitFor(() =>
    expect(alert()).toBe("Couldn't import. Nothing has changed. Try again."),
  );
  await expectNoAxeViolations();
  expect(fullDisk).toHaveBeenCalled();
  expect(await storedGlossaries()).toEqual(before);

  fullDisk.mockRestore();
  await press(user, "Replace everything");
  await screen.findByText("Imported 1 glossary and 2 entries.");
  expect(await storedGlossaries()).toEqual([milan]);
  await waitFor(() => expect(document.activeElement).toBe(importButton()));
});

test("the confirmation can't be closed or confirmed again while it imports", async () => {
  const user = userEvent.setup();
  await saveGlossary([{ term: "casa" }]);
  await openYourData();
  const finishOtherWrite = await keepDatabaseBusy();
  const clear = vi.spyOn(IDBObjectStore.prototype, "clear");

  await importFile(user, deviceFile(dictioFile([milan])));
  const replace = screen.getByRole("button", { name: "Replace everything" });
  fireEvent.click(replace);
  await user.keyboard("{Escape}");
  expect(queryConfirmation()).toBeTruthy();
  finishOtherWrite();

  await screen.findByText("Imported 1 glossary and 2 entries.");
  expect(clear.mock.contexts).toHaveLength(2);
});

test("a double tap on Replace everything doesn't press what the confirmation was over", async () => {
  const user = userEvent.setup();
  await openYourData();
  await chooseFile(user, deviceFile(dictioFile([milan])));
  await findConfirmation();
  const openFilePicker = vi.spyOn(HTMLInputElement.prototype, "click");

  tapAt(screen.getByRole("button", { name: "Replace everything" }), { x: 9 });
  await screen.findByText(/^Imported/);
  tapAt(importButton(), { x: 9, after: 200 });

  expect(openFilePicker).not.toHaveBeenCalled();
});

test("an import closes the Undo bar, and New entry preselects no glossary", async () => {
  const user = userEvent.setup();
  const id = await saveGlossary([{ term: "casa" }]);
  await openRoute(`/glossary?id=${id}`);
  await screen.findByRole("heading", { name: "casa" });
  await press(user, "Delete casa");
  await screen.findByRole("region", { name: "Deleted entry" });
  await user.click(screen.getByRole("link", { name: "Settings" }));
  await screen.findByRole("button", { name: "Import" });

  await importFile(
    user,
    deviceFile(dictioFile([fileGlossary({ entries: [{ term: "casa" }] })])),
  );

  await screen.findByText("Imported 1 glossary and 1 entry.");
  expect(screen.queryByRole("region", { name: "Deleted entry" })).toBeNull();
  await user.click(
    screen.getByRole("link", { name: "Back to your glossaries" }),
  );
  await user.click(await screen.findByRole("button", { name: "Add" }));
  await user.click(await screen.findByRole("menuitem", { name: "New entry" }));
  expect(
    (await screen.findByLabelText<HTMLSelectElement>("Glossary"))
      .selectedOptions[0]?.text,
  ).toBe("Choose a glossary");
});

/** Imports a file as another tab does. */
async function importInAnotherTab(text: string) {
  vi.resetModules();
  const otherTab = await import("@/lib/storage");
  const file = otherTab.parseFile(text);
  if (!file.ok) throw new Error(file.error);
  await act(() => otherTab.replaceAll(file.glossaries));
}

test("an import shows on home in another tab", async () => {
  await saveGlossary([{ term: "casa" }]);
  await openRoute("/");
  await screen.findByRole("link", { name: "Trip to Rome" });

  await importInAnotherTab(dictioFile([milan]));

  await screen.findByRole("link", { name: "Trip to Milan" });
  expect(screen.queryByRole("link", { name: "Trip to Rome" })).toBeNull();
});

test.each([
  { open: "form", path: "/glossary?sheet=new-entry&id=" },
  { open: "training session", path: "/train?id=" },
])(
  "a $open in another tab says that its glossary is gone, even if one by its name is back",
  async ({ path }) => {
    fakeReducedMotion(false);
    const id = await saveGlossary([{ term: "casa" }]);
    await openRoute(`${path}${id}`);
    await screen.findByRole("heading", { name: "casa", hidden: true });

    await importInAnotherTab(
      dictioFile([fileGlossary({ entries: [{ term: "casa" }] })]),
    );

    await screen.findByRole("heading", { name: "This glossary isn't here" });
  },
);

/** Your data, on a screen that can be left and come back to. */
async function renderKeptYourData() {
  const { YourData } = await import("./your-data");
  // Cache Components keeps a visited route mounted inside a hidden <Activity>.
  const settings = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <main>
        <YourData />
      </main>
    </Activity>
  );
  const page = render(settings("visible"));
  await screen.findByRole("button", { name: "Import" });
  return {
    leave: () => page.rerender(settings("hidden")),
    async comeBack() {
      page.rerender(settings("visible"));
      await screen.findByRole("button", { name: "Import" });
    },
  };
}

test("leaving Settings cancels an import that isn't confirmed, and forgets the last one", async () => {
  const user = userEvent.setup();
  const { leave, comeBack } = await renderKeptYourData();
  await chooseFile(user, deviceFile(dictioFile([milan])));
  await findConfirmation();

  leave();
  await comeBack();
  expect(queryConfirmation()).toBeNull();

  await importFile(user, deviceFile(dictioFile([milan])));
  await screen.findByText(/^Imported/);
  leave();
  await comeBack();
  expect(screen.queryByText(/^Imported/)).toBeNull();

  // Still being read when the person leaves.
  const slow = slowFile("slow.json");
  await chooseFile(user, slow.file);
  leave();
  await slow.finishReading(dictioFile([milan]));
  await comeBack();
  expect(queryConfirmation()).toBeNull();
});

test("an import that finishes after leaving Settings says nothing on return", async () => {
  const user = userEvent.setup();
  const { leave, comeBack } = await renderKeptYourData();
  const finishOtherWrite = await keepDatabaseBusy();
  await importFile(user, deviceFile(dictioFile([milan])));

  leave();
  finishOtherWrite();
  await waitFor(async () => expect(await storedGlossaries()).toEqual([milan]));
  await comeBack();

  expect(screen.queryByText(/^Imported/)).toBeNull();
});

test.each([
  { when: "the first entries", saved: [], times: 1 },
  { when: "entries after others", saved: [{ term: "casa" }], times: 0 },
])(
  "importing $when asks the browser to keep dictio's data $times times",
  async ({ saved, times }) => {
    const user = userEvent.setup();
    await saveGlossary(saved);
    const persist = vi.fn(() => Promise.resolve(true));
    // jsdom has no storage manager.
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: { persist },
    });
    await openYourData();

    await importFile(user, deviceFile(dictioFile([milan])));

    await screen.findByText(/^Imported/);
    expect(persist).toHaveBeenCalledTimes(times);
  },
);
