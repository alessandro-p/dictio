import "client-only";

import { Dexie, type Table } from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import { z } from "zod";

import { LANGUAGES } from "@/lib/languages";

const newGlossarySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a name.")
      .max(80, "Use 80 characters or fewer."),
    firstLanguage: languageSchema("Choose a first language."),
    destinationLanguage: languageSchema("Choose a destination language."),
  })
  .refine(
    ({ firstLanguage, destinationLanguage }) =>
      firstLanguage !== destinationLanguage,
    {
      path: ["destinationLanguage"],
      message: "Choose a different language from the first.",
    },
  );

function languageSchema(message: string) {
  return z.enum(
    LANGUAGES.map(({ code }) => code),
    message,
  );
}

type NewGlossary = z.infer<typeof newGlossarySchema>;

export type Glossary = NewGlossary & { id: string };

/** A message for each field that breaks a rule. */
export type GlossaryFieldErrors = Partial<Record<keyof NewGlossary, string>>;

type StoredGlossary = Glossary & {
  /** The normalised name, whose unique index keeps glossary names unique. */
  nameKey: string;
};

class DictioDatabase extends Dexie {
  declare readonly glossaries: Table<StoredGlossary, string>;

  constructor() {
    super("dictio");
    this.version(1).stores({ glossaries: "id, &nameKey" });
  }
}

/**
 * - `out-of-date`: another tab upgraded the database, or this code is older
 *   than the database it found. The connection is closed for good.
 * - `unavailable`: this browser won't open a database.
 */
export type DatabaseState = "ready" | "out-of-date" | "unavailable";

let connection: DictioDatabase | undefined;
let databaseState: DatabaseState | undefined;
const databaseStateListeners = new Set<() => void>();

function setDatabaseState(state: DatabaseState) {
  // Final: an open that then fails, or one that was already under way, must
  // not replace it. Only a reload brings newer code.
  if (databaseState === "out-of-date") return;
  databaseState = state;
  databaseStateListeners.forEach((listener) => listener());
}

function createConnection() {
  const db = new DictioDatabase();

  db.on("versionchange", ({ newVersion }) => {
    // No new version means the database is being deleted, not upgraded.
    if (!newVersion) return true;
    db.close();
    setDatabaseState("out-of-date");
    // Dexie's own handler runs next and would let the next query reopen.
    return false;
  });

  // Should another tab upgrade the database between the check below and the
  // open, Dexie opens the newer one anyway. Failing its "ready" step refuses
  // that before any read or write runs, though after any change Dexie made to
  // the schema while opening.
  db.on(
    "ready",
    () => {
      if (!isNewer(db.backendDB()?.version ?? 0, db)) return;
      setDatabaseState("out-of-date");
      throw new Dexie.VersionError("The stored database is newer");
    },
    true,
  );
  return db;
}

/**
 * The connection, opened on first use and again if the browser dropped it.
 * Every read and write asks for it here, and the database state says why an
 * opening failed. Queries on a connection that isn't open reject. Dexie also
 * reopens by itself on finding the connection dead: should that fail, a read
 * reports it, and a write leaves it to the next call here.
 */
async function openDatabase() {
  const db = (connection ??= createConnection());
  if (databaseState === "out-of-date" || db.isOpen()) return db;
  try {
    // Checked first: asked to open a newer database, Dexie would add back
    // whatever this code's schema has and the newer one dropped.
    if (isNewer(await storedVersion(db.name), db)) {
      db.close();
      setDatabaseState("out-of-date");
    } else {
      await db.open();
      setDatabaseState("ready");
    }
  } catch {
    setDatabaseState("unavailable");
  }
  return db;
}

/**
 * Whether an IndexedDB version is from a newer schema than this code's. Dexie
 * stores version 1 as 10, and may add a few units to it, so only whole
 * versions count.
 */
function isNewer(version: number, db: Dexie) {
  return Math.floor(version / 10) > db.verno;
}

/** The version on disk: 0 if there is no database, or it can't be opened. */
function storedVersion(name: string) {
  return new Promise<number>((resolve) => {
    const request = indexedDB.open(name);
    // Only a missing database needs upgrading here. Don't create it.
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = (event) => {
      event.preventDefault();
      resolve(0);
    };
    request.onsuccess = () => {
      resolve(request.result.version);
      request.result.close();
    };
  });
}

function subscribeToDatabaseState(listener: () => void) {
  databaseStateListeners.add(listener);
  void openDatabase();
  return () => databaseStateListeners.delete(listener);
}

/** Whether dictio can use its database. Undefined until it has tried to open it. */
export function useDatabaseState(): DatabaseState | undefined {
  return useSyncExternalStore(
    subscribeToDatabaseState,
    () => databaseState,
    () => undefined,
  );
}

const alphabetical = new Intl.Collator("en");

/** Every glossary, alphabetical by name. Undefined while loading. */
export function useGlossaries(): Glossary[] | undefined {
  return useLiveQuery(async () => {
    const db = await openDatabase();
    const glossaries = await db.glossaries.toArray().catch(reportFailedRead);
    return glossaries.sort((a, b) => alphabetical.compare(a.name, b.name));
  });
}

/**
 * A live query's rejection is thrown while rendering, which would replace the
 * whole layout, notice included. So a failed read becomes the database state,
 * and rejects with an error liveQuery ignores: the screen keeps what it showed.
 */
function reportFailedRead(error: Error): never {
  // liveQuery ignores these already. Closing the connection causes them, as
  // when the database is deleted, so they don't mean storage is unavailable.
  if (!["DatabaseClosedError", "AbortError"].includes(error.name)) {
    setDatabaseState("unavailable");
  }
  throw new Dexie.DatabaseClosedError();
}

/** Saves a new glossary from form values, checking every glossary rule. */
export async function createGlossary(
  values: unknown,
): Promise<
  | { ok: true; id: string }
  | { ok: false; error: "invalid"; fields: GlossaryFieldErrors }
  | { ok: false; error: "duplicate-name" }
  | { ok: false; error: "storage-failed" }
> {
  const parsed = newGlossarySchema.safeParse(values);
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    const fields: GlossaryFieldErrors = {};
    for (const field of newGlossarySchema.keyof().options) {
      const message = fieldErrors[field]?.[0];
      if (message) fields[field] = message;
    }
    return { ok: false, error: "invalid", fields };
  }

  try {
    // Inside the try: browsers only offer randomUUID over HTTPS or localhost.
    const glossary: Glossary = { id: crypto.randomUUID(), ...parsed.data };
    const db = await openDatabase();
    await db.glossaries.add({
      ...glossary,
      nameKey: glossary.name.toLowerCase(),
    });
    return { ok: true, id: glossary.id };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Dexie.ConstraintError
          ? "duplicate-name"
          : "storage-failed",
    };
  }
}
