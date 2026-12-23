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

let openedDatabase: Promise<DictioDatabase> | undefined;
let databaseState: DatabaseState | undefined;
const databaseStateListeners = new Set<() => void>();

function setDatabaseState(state: DatabaseState) {
  databaseState = state;
  databaseStateListeners.forEach((listener) => listener());
}

/** The database, opened on first use. */
function database(): Promise<DictioDatabase> {
  return (openedDatabase ??= openDatabase());
}

/** A new connection. If it can't be opened, the database state says why. */
async function openDatabase() {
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
  // open, Dexie opens the newer one anyway. Failing its "ready" step, on every
  // reopening, refuses that before any read or write runs.
  db.on(
    "ready",
    () => {
      if (!isNewer(db.backendDB()?.version ?? 0, db)) return;
      setDatabaseState("out-of-date");
      throw new Dexie.VersionError("The stored database is newer");
    },
    true,
  );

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
    if (databaseState !== "out-of-date") setDatabaseState("unavailable");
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
  void database();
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
    const db = await database();
    const glossaries = await db.glossaries.toArray();
    return glossaries.sort((a, b) => alphabetical.compare(a.name, b.name));
  });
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

  const glossary: Glossary = { id: crypto.randomUUID(), ...parsed.data };
  try {
    const db = await database();
    await db.glossaries.add({
      ...glossary,
      nameKey: glossary.name.toLowerCase(),
    });
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Dexie.ConstraintError
          ? "duplicate-name"
          : "storage-failed",
    };
  }
  return { ok: true, id: glossary.id };
}
