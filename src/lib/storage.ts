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

let openedDatabase: DictioDatabase | undefined;
let databaseState: DatabaseState | undefined;
const databaseStateListeners = new Set<() => void>();

function setDatabaseState(state: DatabaseState) {
  databaseState = state;
  databaseStateListeners.forEach((listener) => listener());
}

/** The database, opened on first use. */
function database(): DictioDatabase {
  if (openedDatabase) return openedDatabase;
  const db = new DictioDatabase();
  openedDatabase = db;

  db.on("versionchange", ({ newVersion }) => {
    // No new version means the database is being deleted, not upgraded.
    if (!newVersion) return true;
    db.close();
    setDatabaseState("out-of-date");
    // Dexie's own handler runs next and would let the next query reopen.
    return false;
  });

  // Asked for an older version than the one stored, Dexie opens the newer one
  // anyway. Failing its "ready" step, on every reopening, refuses that before
  // any read or write runs. Dexie stores version 1 as 10, and may add a few
  // units to it, so only whole versions count.
  db.on(
    "ready",
    () => {
      const stored = Math.floor((db.backendDB()?.version ?? 0) / 10);
      if (stored <= db.verno) return;
      setDatabaseState("out-of-date");
      throw new Dexie.VersionError("The stored database is newer");
    },
    true,
  );

  db.open().then(
    () => setDatabaseState("ready"),
    () => {
      if (databaseState !== "out-of-date") setDatabaseState("unavailable");
    },
  );
  return db;
}

function subscribeToDatabaseState(listener: () => void) {
  databaseStateListeners.add(listener);
  database();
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
    const glossaries = await database().glossaries.toArray();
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
    await database().glossaries.add({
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
