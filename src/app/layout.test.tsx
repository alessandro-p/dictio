import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { Dexie } from "dexie";
import { forceCloseDatabase } from "fake-indexeddb";
import { beforeEach, expect, test, vi, type MockInstance } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import {
  addGlossary,
  fillNewGlossary,
  glossaryNames,
  openNewGlossary,
} from "@/test/new-glossary";
import { seedDatabase } from "@/test/seed-database";

vi.mock("next/font/google", () => ({
  Nunito: () => ({ variable: "font-sans" }),
}));

const reload = vi.fn();

beforeEach(() => {
  reload.mockClear();
  // jsdom can't navigate, and its own location.reload can't be replaced.
  vi.stubGlobal("location", {
    href: "http://localhost:3000/",
    get search() {
      return document.location.search;
    },
    reload,
  });
});

async function openDictio() {
  const { default: RootLayout } = await import("./layout");
  const { HomeGlossaries } = await import("./home-glossaries");
  render(
    <RootLayout params={Promise.resolve({})}>
      <main>
        <HomeGlossaries />
      </main>
    </RootLayout>,
    { container: document },
  );
}

/** Another tab running a newer dictio, whose database version is higher. */
function upgradeDatabaseInAnotherTab() {
  // It keeps the store and index this code writes to, so only dictio's guard
  // can stop an older tab's write.
  return seedDatabase(1000, (database) => {
    if (database.objectStoreNames.contains("glossaries")) return;
    database
      .createObjectStore("glossaries", { keyPath: "id" })
      .createIndex("nameKey", "nameKey", { unique: true });
  });
}

/** A newer dictio's database, with data, that no longer has the name index. */
function createNewerDatabaseWithoutNameIndex() {
  return seedDatabase(20, (database) => {
    database
      .createObjectStore("glossaries", { keyPath: "id" })
      .add({ id: "newer", name: "From a newer dictio" });
  });
}

/** The database as it is on disk, read without changing it. */
function inspectDatabase() {
  return new Promise<{ version: number; indexes: string[] }>(
    (resolve, reject) => {
      const request = indexedDB.open("dictio");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const store = db.transaction("glossaries").objectStore("glossaries");
        resolve({ version: db.version, indexes: [...store.indexNames] });
        db.close();
      };
    },
  );
}

async function expectBlockingNotice(message: string) {
  const notice = await screen.findByRole("alertdialog", { name: message });
  // What's behind a modal dialog is hidden from everyone.
  expect(screen.queryByRole("main")).toBeNull();
  await expectNoAxeViolations();

  const user = userEvent.setup();
  await user.keyboard("{Escape}");
  expect(notice.isConnected).toBe(true);
  expect(reload).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Reload" }));
  expect(reload).toHaveBeenCalledOnce();
}

/** Behind the notice, a read that can't finish leaves home as it was. */
function expectHomeStillLoading() {
  const home = within(screen.getByRole("main", { hidden: true }));
  expect(home.getByRole("status", { hidden: true }).textContent).toBe(
    "Loading your glossaries…",
  );
}

test("the root layout shows a banner that can't be dismissed", async () => {
  await openDictio();

  const banner = screen.getByRole("alert");
  expect(banner.textContent).toBe(
    "Experimental playground: your data stays in this browser and can be lost. About your data",
  );
  expect(
    screen.getByRole("link", { name: "About your data" }).getAttribute("href"),
  ).toBe("/settings#about-your-data");
  expect(within(banner).queryByRole("button")).toBeNull();
  expect(
    await screen.findByRole("button", { name: "New glossary" }),
  ).toBeTruthy();
  await expectNoAxeViolations();
});

test("the banner's link leads to a section of Settings", async () => {
  history.replaceState(null, "", "/settings");
  const { default: RootLayout } = await import("./layout");
  const { default: SettingsPage } = await import("./settings/page");
  render(
    <RootLayout params={Promise.resolve({})}>
      <SettingsPage />
    </RootLayout>,
    { container: document },
  );

  const link = within(screen.getByRole("alert")).getByRole("link", {
    name: "About your data",
  });

  const { id } = screen.getByRole("region", { name: "About your data" });
  expect(link.getAttribute("href")).toBe(`/settings#${id}`);
  await expectNoAxeViolations();
});

test("the root layout has no banner over training", async () => {
  history.replaceState(null, "", "/train");
  const { default: RootLayout } = await import("./layout");
  const { default: TrainPage } = await import("./train/page");

  render(
    <RootLayout params={Promise.resolve({})}>
      <TrainPage />
    </RootLayout>,
    { container: document },
  );

  await screen.findByRole("heading", { name: "This glossary isn't here" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByText(/Experimental playground/)).toBeNull();
});

test("a browser that can't store data gets a notice that blocks dictio", async () => {
  vi.spyOn(indexedDB, "open").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });

  await openDictio();

  await expectBlockingNotice("dictio can't store data in this browser.");
  expectHomeStillLoading();
});

const italianToEnglish = { first: "Italian", destination: "English" };

/** Home, listing a glossary the person has already saved. */
async function openDictioWithAGlossary(user: UserEvent) {
  await openDictio();
  await screen.findByRole("button", { name: "New glossary" });
  await addGlossary(user, { name: "Trip to Rome", ...italianToEnglish });
  await waitFor(() => expect(glossaryNames()).toEqual(["Trip to Rome"]));
}

test("a dropped connection is reopened, and the next glossary is saved", async () => {
  const user = userEvent.setup();
  const open = vi.spyOn(indexedDB, "open");
  await openDictioWithAGlossary(user);

  dropConnections(open);
  await addGlossary(user, { name: "Verbs", ...italianToEnglish });

  await waitFor(() =>
    expect(glossaryNames()).toEqual(["Trip to Rome", "Verbs"]),
  );
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("a dropped connection that can't be reopened gets the same notice", async () => {
  const user = userEvent.setup();
  const open = vi.spyOn(indexedDB, "open");
  await openDictio();
  await screen.findByRole("button", { name: "New glossary" });
  await openNewGlossary(user);
  await fillNewGlossary(user, { name: "Trip to Rome", ...italianToEnglish });

  dropConnections(open);
  open.mockImplementation(() => {
    throw new DOMException("Storage is gone", "UnknownError");
  });
  await user.click(screen.getByRole("button", { name: "Create glossary" }));

  await expectBlockingNotice("dictio can't store data in this browser.");
});

test("a connection dropped after a save that began while the database was opening gets the same notice", async () => {
  const user = userEvent.setup();
  const { createGlossary } = await import("@/lib/storage");
  const realOpen = indexedDB.open.bind(indexedDB);
  let save: ReturnType<typeof createGlossary> | undefined;
  const open = vi
    .spyOn(indexedDB, "open")
    .mockImplementation((name, version) => {
      // dictio has looked at the stored version, and now asks for its own.
      // A save that starts now looks at the stored version again.
      if (version !== undefined) {
        save ??= Promise.resolve().then(() =>
          createGlossary({
            name: "Trip to Rome",
            firstLanguage: "it",
            destinationLanguage: "en",
          }),
        );
      }
      return realOpen(name, version);
    });
  await openDictio();
  await waitFor(() => expect(glossaryNames()).toEqual(["Trip to Rome"]));
  expect(await save).toMatchObject({ ok: true });

  dropConnections(open);
  open.mockImplementation(() => {
    throw new DOMException("Storage is gone", "UnknownError");
  });
  await addGlossary(user, { name: "Verbs", ...italianToEnglish });

  await expectBlockingNotice("dictio can't store data in this browser.");
});

test("a read that fails after home has loaded gets the same notice", async () => {
  const user = userEvent.setup();
  const open = vi.spyOn(indexedDB, "open");
  await openDictioWithAGlossary(user);
  const connections = openedConnections(open);
  const otherTab = new Dexie("dictio");
  await otherTab.open();

  // Closed without the "close" event, so Dexie only finds out when the next
  // read fails, and then reopens the database itself.
  connections.forEach((connection) => connection.close());
  open.mockImplementation(() => {
    throw new DOMException("Storage is gone", "UnknownError");
  });
  // In a transaction, so home reads the database again, not Dexie's cache.
  await otherTab.transaction("rw", "glossaries", () =>
    otherTab.table("glossaries").add({ id: "other", nameKey: "other" }),
  );

  await expectBlockingNotice("dictio can't store data in this browser.");
  // Home keeps what it was showing behind the notice.
  expect(
    screen.getByRole("heading", { name: "Trip to Rome", hidden: true }),
  ).toBeTruthy();
  otherTab.close();
});

test.each([
  {
    read: "entries",
    store: () => IDBIndex,
    method: "openKeyCursor" as const,
  },
  {
    read: "last glossary used",
    store: () => IDBObjectStore,
    method: "get" as const,
  },
])(
  "home's read of the $read failing gets the same notice",
  async ({ store, method }) => {
    await saveGlossary();
    const read = vi
      .spyOn(store().prototype, method)
      .mockImplementation(failToRead);

    await openDictio();

    await expectBlockingNotice("dictio can't store data in this browser.");
    expect(read).toHaveBeenCalled();
    expectHomeStillLoading();
  },
);

test.each([
  { read: "glossary", store: () => IDBObjectStore, method: "get" as const },
  { read: "entry count", store: () => IDBIndex, method: "count" as const },
  { read: "entries", store: () => IDBIndex, method: "getAll" as const },
])(
  "the glossary screen's read of the $read failing gets the same notice",
  async ({ store, method }) => {
    const id = await saveGlossary();
    history.replaceState(null, "", `/glossary?id=${id}`);
    const read = vi
      .spyOn(store().prototype, method)
      .mockImplementation(failToRead);
    const { default: RootLayout } = await import("./layout");
    const { GlossaryScreen } = await import("./glossary/glossary-screen");

    render(
      <RootLayout params={Promise.resolve({})}>
        <main>
          <GlossaryScreen />
        </main>
      </RootLayout>,
      { container: document },
    );

    await expectBlockingNotice("dictio can't store data in this browser.");
    expect(read).toHaveBeenCalled();
  },
);

test.each(["glossaries", "entries"])(
  "search's read of the %s failing gets the same notice",
  async (table) => {
    await saveGlossary();
    const getAll = IDBObjectStore.prototype.getAll;
    const read = vi
      .spyOn(IDBObjectStore.prototype, "getAll")
      .mockImplementation(function (this: IDBObjectStore, ...args) {
        return this.name === table ? failToRead() : getAll.apply(this, args);
      });
    const { default: RootLayout } = await import("./layout");
    const { default: SearchPage } = await import("./search/page");

    render(
      <RootLayout params={Promise.resolve({})}>
        <SearchPage />
      </RootLayout>,
      { container: document },
    );

    await expectBlockingNotice("dictio can't store data in this browser.");
    expect(read).toHaveBeenCalled();
  },
);

test.each([
  // The index of tags, read key by key.
  { read: "tags", method: "openKeyCursor" as const, index: "tags" },
  // By tag through a cursor, and by glossary all at once.
  { read: "entries with a tag", method: "openCursor" as const, index: "tags" },
  {
    read: "entries in a glossary",
    method: "getAll" as const,
    index: "glossaryId",
  },
])(
  "search's read of the $read failing gets the same notice",
  async ({ method, index }) => {
    const user = userEvent.setup();
    const glossaryId = await saveGlossary();
    const { saveEntry } = await import("@/lib/storage");
    await saveEntry({
      glossaryId,
      term: "casa",
      translations: ["house"],
      exampleSentences: [],
      note: "",
      tags: ["home"],
    });
    const original = IDBIndex.prototype[method] as (
      ...args: unknown[]
    ) => IDBRequest;
    const read = vi
      .spyOn(IDBIndex.prototype, method)
      .mockImplementation(function (this: IDBIndex, ...args: unknown[]) {
        return this.name === index ? failToRead() : original.apply(this, args);
      });
    const { startSearchIn } = await import("@/lib/search-start");
    if (index === "glossaryId") startSearchIn(glossaryId);
    const { default: RootLayout } = await import("./layout");
    const { default: SearchPage } = await import("./search/page");

    render(
      <RootLayout params={Promise.resolve({})}>
        <SearchPage />
      </RootLayout>,
      { container: document },
    );
    if (method === "openCursor") {
      await user.click(await screen.findByRole("combobox", { name: "Tag" }));
      await user.click(await screen.findByRole("option", { name: "home" }));
    }

    await expectBlockingNotice("dictio can't store data in this browser.");
    expect(read).toHaveBeenCalled();
  },
);

/** A glossary saved on an earlier visit. */
async function saveGlossary() {
  const { createGlossary } = await import("@/lib/storage");
  const saved = await createGlossary({
    name: "Trip to Rome",
    firstLanguage: "it",
    destinationLanguage: "en",
  });
  if (!saved.ok) throw new Error(saved.error);
  return saved.id;
}

function failToRead(): never {
  throw new DOMException("The read failed", "UnknownError");
}

test("a read that is only aborted doesn't block dictio", async () => {
  const read = vi
    .spyOn(IDBObjectStore.prototype, "getAll")
    .mockImplementation(() => {
      throw new DOMException("The transaction was aborted", "AbortError");
    });

  await openDictio();
  await waitFor(() => expect(read).toHaveBeenCalled());
  // Long enough for the rejection to reach the screen.
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(screen.queryByRole("alertdialog")).toBeNull();
  expectHomeStillLoading();
});

/**
 * Every connection dictio has opened. The one it reads and writes with isn't
 * always the last: a read or write that starts while the database is opening
 * makes a connection of its own, to look at the stored version.
 */
function openedConnections(open: MockInstance<IDBFactory["open"]>) {
  return open.mock.results.flatMap(({ type, value }) => {
    // No result: looking at the version of a database that doesn't exist yet.
    return type === "return" && value.result ? [value.result] : [];
  });
}

/** Closes dictio's connections as a browser does when it takes storage away. */
function dropConnections(open: MockInstance<IDBFactory["open"]>) {
  for (const connection of openedConnections(open)) {
    forceCloseDatabase(
      connection as unknown as Parameters<typeof forceCloseDatabase>[0],
    );
  }
}

test("a tab left open while another one upgrades the database is blocked, keeping what was typed", async () => {
  const user = userEvent.setup();
  await openDictio();
  await screen.findByRole("button", { name: "New glossary" });
  await openNewGlossary(user);
  const name = screen.getByLabelText<HTMLInputElement>("Name");
  await user.type(name, "Half-typed");
  expect(screen.queryByRole("alertdialog")).toBeNull();

  await upgradeDatabaseInAnotherTab();

  await expectBlockingNotice(
    "dictio was updated in another tab. Reload to keep going.",
  );
  expect(name.isConnected).toBe(true);
  expect(name.value).toBe("Half-typed");
});

test("a blocked tab doesn't reopen the database when the newer dictio writes to it", async () => {
  await openDictio();
  await screen.findByRole("button", { name: "New glossary" });
  const newer = new Dexie("dictio");
  newer.version(2).stores({ glossaries: "id, &nameKey" });
  await newer.open();
  await screen.findByRole("alertdialog");
  const open = vi.spyOn(indexedDB, "open");

  await newer.table("glossaries").add({ id: "newer", nameKey: "newer" });
  // Long enough for a live read to run again, and to reopen if it could.
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(open).not.toHaveBeenCalled();
  newer.close();
});

test("deleting the database, as from devtools, doesn't block dictio", async () => {
  const user = userEvent.setup();
  await openDictioWithAGlossary(user);

  await new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase("dictio");
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
  await addGlossary(user, { name: "Verbs", ...italianToEnglish });

  // The database is made again, without what was in the deleted one.
  await waitFor(() => expect(glossaryNames()).toEqual(["Verbs"]));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

test("a tab running older code than the database is blocked, and writes nothing", async () => {
  await upgradeDatabaseInAnotherTab();

  await openDictio();

  await expectBlockingNotice(
    "dictio was updated in another tab. Reload to keep going.",
  );
  expectHomeStillLoading();
  const { createGlossary } = await import("@/lib/storage");
  expect(
    await createGlossary({
      name: "Trip to Rome",
      firstLanguage: "it",
      destinationLanguage: "en",
    }),
  ).toEqual({ ok: false, error: "storage-failed" });
});

test("a tab running older code doesn't alter a newer database's schema", async () => {
  await createNewerDatabaseWithoutNameIndex();

  await openDictio();

  await screen.findByRole("alertdialog", {
    name: "dictio was updated in another tab. Reload to keep going.",
  });
  expectHomeStillLoading();
  expect(await inspectDatabase()).toEqual({ version: 20, indexes: [] });
});

test("an upgrade that lands while dictio is opening still blocks it", async () => {
  const open = indexedDB.open.bind(indexedDB);
  vi.spyOn(indexedDB, "open").mockImplementation((name, version) => {
    // dictio has looked at the stored version, and now asks for its own.
    if (version === 10) {
      const upgrade = open(name, 1000);
      upgrade.onsuccess = () => upgrade.result.close();
    }
    return open(name, version);
  });

  await openDictio();

  await screen.findByRole("alertdialog", {
    name: "dictio was updated in another tab. Reload to keep going.",
  });
  expectHomeStillLoading();
});
