import "client-only";

import { Dexie, type Table, type Transaction } from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";

import type { CalendarDate } from "@/lib/calendar-date";
import { LANGUAGES } from "@/lib/languages";
import {
  MIGRATIONS,
  type GlossaryData,
  type Migration,
} from "@/lib/migrations";
import { searchEntries, type EntryMatches } from "@/lib/search";
import { leastUsedTint, TINTS, type Tint } from "@/lib/tints";

const glossaryNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(80, "Use 80 characters or fewer.");

const newGlossarySchema = z
  .object({
    name: glossaryNameSchema,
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

/** What is stored about a glossary, apart from its entries. */
type GlossaryRecord = NewGlossary & { id: string; tint: Tint };

export type Glossary = GlossaryRecord & { entryCount: number };

/** A message for each field that breaks a rule. */
export type GlossaryFieldErrors = FieldErrors<NewGlossary>;

type FieldErrors<Values> = {
  [field in keyof Values]?: string | undefined;
};

/** Why a glossary wasn't saved. */
export type GlossaryFailure =
  | { ok: false; error: "invalid"; fields: GlossaryFieldErrors }
  | { ok: false; error: "duplicate-name" }
  | { ok: false; error: "storage-failed" };

type StoredGlossary = GlossaryRecord & {
  /** The normalised name, whose unique index keeps glossary names unique. */
  nameKey: string;
};

/** The most translations an entry can have, and example sentences, and tags. */
export const MAX_LIST_ITEMS = 10;

const entrySchema = z.object({
  glossaryId: z.string().min(1, "Choose a glossary."),
  term: textSchema("term", 200).min(1, "Enter a term."),
  translations: listSchema(
    "translations",
    textSchema("translation", 200),
  ).refine(({ length }) => length > 0, "Enter a translation."),
  exampleSentences: listSchema(
    "example sentences",
    textSchema("example sentence", 500),
  ),
  note: textSchema("note", 2000),
  tags: listSchema(
    "tags",
    textSchema("tag", 40).refine(
      (tag) => !tag.includes(","),
      "A tag can't have commas.",
    ),
    withoutRepeats,
  ),
});

function textSchema(name: string, max: number) {
  const limit = max.toLocaleString("en");
  return z
    .string()
    .trim()
    .max(max, `The ${name} is too long. Use ${limit} characters or fewer.`);
}

/** A list without its blank items, which don't count towards its limit. */
function listSchema(
  name: string,
  item: z.ZodType<string>,
  tidy = (items: string[]) => items,
) {
  return z
    .array(item)
    .transform((items) => tidy(items.filter((text) => text !== "")))
    .refine(
      ({ length }) => length <= MAX_LIST_ITEMS,
      `Use ${MAX_LIST_ITEMS} ${name} or fewer.`,
    );
}

/** Of the texts that differ only in case, keeps the first. */
function withoutRepeats(texts: string[]) {
  const keys = texts.map(caseKey);
  return texts.filter((text, index) => keys.indexOf(caseKey(text)) === index);
}

type EntryValues = z.infer<typeof entrySchema>;

/**
 * A message for each field that breaks a rule. A list has one for each of its
 * items, by position, and one about the whole list is at its first item.
 */
export type EntryFieldErrors = {
  [field in keyof EntryValues]?: EntryValues[field] extends string[]
    ? (string | undefined)[] | undefined
    : string | undefined;
};

/** Why an entry wasn't saved. */
export type EntryFailure =
  | { ok: false; error: "invalid"; fields: EntryFieldErrors }
  | {
      ok: false;
      error: "duplicate-term";
      glossaryId: string;
      existingEntryId: string;
    }
  | { ok: false; error: "storage-failed" };

/** Its lists are in the order the person chose, the primary translation first. */
export type Entry = EntryValues & { id: string };

type StoredEntry = Entry & {
  /** The normalised term, unique in its glossary through an index over both. */
  termKey: string;
};

/** The last export. */
export type LastExport = {
  date: CalendarDate;
  /** Tells it from the exports before it, also those of the same day. */
  at: number;
};

/** What dictio remembers that isn't a person's content. */
type Settings = {
  /** The glossary that the last new entry went to. */
  lastGlossaryId: string;
  lastExport: LastExport;
  /** The day from which the export reminder can show again, once dismissed. */
  exportReminderSnoozedUntil: CalendarDate;
};

/** One of the settings, as stored. */
type Setting = {
  [Key in keyof Settings]: { key: Key; value: Settings[Key] };
}[keyof Settings];

class DictioDatabase extends Dexie {
  declare readonly glossaries: Table<StoredGlossary, string>;
  declare readonly entries: Table<StoredEntry, string>;
  declare readonly settings: Table<Setting, Setting["key"]>;

  constructor() {
    super("dictio");
    this.version(1).stores({
      glossaries: "id, &nameKey",
      entries: "id, glossaryId, *tags, &[glossaryId+termKey]",
      settings: "key",
    });
    // Each takes the next database version. Once a change to the schema alone,
    // such as a new index, has taken one too, those after it come one later.
    MIGRATIONS.forEach((migration, index) => {
      this.version(index + 2).upgrade((upgrade) =>
        migrateStoredData(upgrade, migration),
      );
    });
  }
}

/** Has stored data go through a migration, or stay as it is if any of it fails. */
async function migrateStoredData(upgrade: Transaction, migration: Migration) {
  const glossaryTable = upgrade.table("glossaries");
  const entryTable = upgrade.table("entries");
  const stored: GlossaryData[] = [];
  for (const glossary of await glossaryTable.toArray()) {
    const entries = await entryTable
      .where({ glossaryId: glossary.id })
      .toArray();
    stored.push({ ...glossary, entries });
  }

  const migrated = migration(stored);
  // Emptied first, as one entry's new term can be another's old one.
  await glossaryTable.clear();
  await entryTable.clear();
  for (const { entries, ...glossary } of migrated) {
    await glossaryTable.add({ ...glossary, nameKey: caseKey(glossary.name) });
    await entryTable.bulkAdd(
      entries.map((entry) => ({ ...entry, termKey: caseKey(entry.term) })),
    );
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
    return readGlossaries(await openDatabase());
  });
}

/** Every glossary, alphabetical by name. */
async function readGlossaries(db: DictioDatabase): Promise<Glossary[]> {
  // One read after the other. Started together, whichever fails second can
  // hide why the first one did.
  const glossaries = await db.glossaries.toArray().catch(reportFailedRead);
  const entryGlossaryIds = await db.entries
    .orderBy("glossaryId")
    .keys()
    .catch(reportFailedRead);

  const entryCounts = new Map<unknown, number>();
  for (const id of entryGlossaryIds) {
    entryCounts.set(id, (entryCounts.get(id) ?? 0) + 1);
  }
  return glossaries
    .map((glossary) => ({
      ...glossary,
      entryCount: entryCounts.get(glossary.id) ?? 0,
    }))
    .sort(compareGlossaries);
}

function compareGlossaries(a: GlossaryRecord, b: GlossaryRecord) {
  return alphabetical.compare(a.name, b.name);
}

/** One glossary. Undefined while loading, null if this browser hasn't got it. */
export function useGlossary(id: string): Glossary | null | undefined {
  const read = useLiveQuery(async () => {
    const db = await openDatabase();
    const glossary = await db.glossaries.get(id).catch(reportFailedRead);
    if (!glossary) return { id, glossary: null };
    const entryCount = await db.entries
      .where({ glossaryId: id })
      .count()
      .catch(reportFailedRead);
    return { id, glossary: { ...glossary, entryCount } };
  }, [id]);

  // After a change of id, the live query returns the last glossary until it
  // has read the next one.
  return read?.id === id ? read.glossary : undefined;
}

/** The order of a glossary's entries: alphabetical by term. */
export function compareEntries(a: Entry, b: Entry) {
  return alphabetical.compare(a.term, b.term);
}

/** A glossary's entries, in `compareEntries` order. Undefined while loading. */
export function useEntries(glossaryId: string): Entry[] | undefined {
  const read = useLiveQuery(async () => {
    const db = await openDatabase();
    const entries = await db.entries
      .where({ glossaryId })
      .toArray()
      .catch(reportFailedRead);
    entries.sort(compareEntries);
    return { glossaryId, entries };
  }, [glossaryId]);

  // As in useGlossary, the last glossary's entries may still be here.
  return read?.glossaryId === glossaryId ? read.entries : undefined;
}

/**
 * One entry. Undefined while loading or without an id, null if this browser
 * hasn't got it.
 */
export function useEntry(id: string | undefined): Entry | null | undefined {
  const read = useLiveQuery(async () => {
    if (id === undefined) return undefined;
    const db = await openDatabase();
    const entry = await db.entries.get(id).catch(reportFailedRead);
    return { id, entry: entry ?? null };
  }, [id]);

  // As in useGlossary, the last entry may still be here.
  return id !== undefined && read?.id === id ? read.entry : undefined;
}

/** What a search is narrowed to, whatever its query. */
export type SearchFilters = {
  glossaryId?: string | undefined;
  /** In any case, as entries can differ in how they write it. */
  tag?: string | undefined;
};

/** Whether an entry is one of those that these filters leave to search. */
export function passesFilters(
  entry: Entry,
  { glossaryId, tag }: SearchFilters,
) {
  return (
    (glossaryId === undefined || entry.glossaryId === glossaryId) &&
    (tag === undefined || entry.tags.some((other) => isSameTag(other, tag)))
  );
}

function isSameTag(a: string, b: string) {
  return caseKey(a) === caseKey(b);
}

export type Search = {
  /**
   * The entries that match the query, best match first, with what matched in
   * each. Every entry the filters leave without a query, and undefined without
   * either.
   */
  results: ReadonlyMap<Entry, EntryMatches> | undefined;
  /** What the results are narrowed to, a moment after the person asks for it. */
  filters: SearchFilters;
  /** Every entry the filters leave, in `compareEntries` order. */
  entries: Entry[];
  /** Every glossary, by id, in alphabetical order. */
  glossaries: ReadonlyMap<string, Glossary>;
  /** Every tag of any entry, alphabetical, once whatever its case. */
  tags: string[];
};

/**
 * Searches the entries that the filters leave. Undefined while loading, but a
 * change of filters keeps the last search until the new one has been read.
 */
export function useSearch(
  query: string,
  { glossaryId, tag }: SearchFilters,
): Search | undefined {
  // Read once, not for each query: no index can find text inside a field.
  const read = useLiveQuery(async () => {
    const db = await openDatabase();
    const glossaries = await readGlossaries(db);
    const filters = {
      // A deleted glossary has no name for the picker to show and clear, so it
      // filters nothing.
      glossaryId: glossaries.find(({ id }) => id === glossaryId)?.id,
      tag,
    };
    const storedTags = await readTags(db);
    const entries = await readFilteredEntries(db, filters, storedTags);
    return {
      filters,
      entries: entries.sort(compareEntries),
      glossaries: new Map(glossaries.map((g) => [g.id, g])),
      tags: withoutRepeats(storedTags),
    };
  }, [glossaryId, tag]);

  return useMemo(() => {
    if (!read) return undefined;
    const isSearching =
      query.trim() !== "" ||
      read.filters.glossaryId !== undefined ||
      read.filters.tag !== undefined;
    return {
      ...read,
      results: isSearching ? searchEntries(read.entries, query) : undefined,
    };
  }, [read, query]);
}

/** Every tag as entries have it, alphabetical. */
async function readTags(db: DictioDatabase) {
  const tags = await db.entries
    .orderBy("tags")
    .uniqueKeys()
    .catch(reportFailedRead);
  return tags.map(String).sort(alphabetical.compare);
}

/**
 * The entries that pass the filters. An index finds them by tag or by glossary,
 * but IndexedDB can't have one for both. A tag then usually leaves fewer.
 */
async function readFilteredEntries(
  db: DictioDatabase,
  filters: SearchFilters,
  storedTags: string[],
) {
  const { glossaryId, tag } = filters;
  if (tag !== undefined) {
    const spellings = storedTags.filter((stored) => isSameTag(stored, tag));
    const tagged = await db.entries
      .where("tags")
      .anyOf(spellings)
      .toArray()
      .catch(reportFailedRead);
    return tagged.filter((entry) => passesFilters(entry, filters));
  }
  const entries =
    glossaryId === undefined
      ? db.entries.toCollection()
      : db.entries.where({ glossaryId });
  return entries.toArray().catch(reportFailedRead);
}

/**
 * The glossary the last new entry went to, which may have been deleted since.
 * Undefined while loading, null if there hasn't been an entry.
 */
export function useLastGlossaryId(): string | null | undefined {
  return useSetting("lastGlossaryId");
}

/**
 * The last export. Undefined while loading, null if there hasn't been one.
 */
export function useLastExport(): LastExport | null | undefined {
  return useSetting("lastExport");
}

/**
 * The day from which the export reminder can show again. Undefined while
 * loading, null if it hasn't been dismissed.
 */
export function useExportReminderSnoozedUntil():
  CalendarDate | null | undefined {
  return useSetting("exportReminderSnoozedUntil");
}

/** A setting's value. Undefined while loading, null if it isn't set. */
function useSetting<Key extends keyof Settings>(key: Key) {
  return useLiveQuery(async () => {
    const db = await openDatabase();
    const setting = await db.settings.get(key).catch(reportFailedRead);
    // The setting under a key is the one for that key.
    return (setting?.value ?? null) as Settings[Key] | null;
  }, [key]);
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

/**
 * For values that break a rule none of their fields can show, as when they
 * aren't an object. Without a message anywhere, a form would seem to do nothing.
 */
const noFieldAtFault = { ok: false, error: "storage-failed" } as const;

/** Saves a new glossary from form values, checking every glossary rule. */
export async function createGlossary(
  values: unknown,
): Promise<{ ok: true; id: string } | GlossaryFailure> {
  const parsed = newGlossarySchema.safeParse(values);
  if (!parsed.success) {
    const { properties } = z.treeifyError(parsed.error);
    if (!properties) return noFieldAtFault;
    return {
      ok: false,
      error: "invalid",
      fields: {
        name: properties.name?.errors[0],
        firstLanguage: properties.firstLanguage?.errors[0],
        destinationLanguage: properties.destinationLanguage?.errors[0],
      },
    };
  }

  try {
    // Inside the try: browsers only offer randomUUID over HTTPS or localhost.
    const id = crypto.randomUUID();
    const db = await openDatabase();
    // One transaction, so two tabs can't both take the same least-used tint.
    await db.transaction("rw", db.glossaries, async () => {
      const glossaries = await db.glossaries.toArray();
      await db.glossaries.add({
        id,
        ...parsed.data,
        tint: leastUsedTint(glossaries.map(({ tint }) => tint)),
        nameKey: caseKey(parsed.data.name),
      });
    });
    return { ok: true, id };
  } catch (error) {
    return failedSave(error);
  }
}

/**
 * Gives a glossary a new name, under the same rules as a new glossary's. One
 * that another tab has deleted meanwhile stays deleted.
 */
export async function renameGlossary(
  id: string,
  name: unknown,
): Promise<{ ok: true } | GlossaryFailure> {
  const parsed = glossaryNameSchema.safeParse(name);
  if (!parsed.success) {
    const message = z.flattenError(parsed.error).formErrors[0];
    return { ok: false, error: "invalid", fields: { name: message } };
  }

  try {
    const db = await openDatabase();
    await db.transaction("rw", db.glossaries, async () => {
      const glossary = await db.glossaries.get(id);
      if (!glossary) return;
      await db.glossaries.put({
        ...glossary,
        name: parsed.data,
        nameKey: caseKey(parsed.data),
      });
    });
    return { ok: true };
  } catch (error) {
    return failedSave(error);
  }
}

/** Deletes a glossary and all its entries, or nothing if any of it fails. */
export async function deleteGlossary(
  id: string,
): Promise<{ ok: true } | { ok: false; error: "storage-failed" }> {
  try {
    const db = await openDatabase();
    await db.transaction("rw", db.glossaries, db.entries, async () => {
      await db.entries.where({ glossaryId: id }).delete();
      await db.glossaries.delete(id);
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "storage-failed" };
  }
}

/**
 * Saves form values as a new entry of a glossary, or as the entry with this
 * id, checking every entry rule. The first new one asks the browser to keep
 * dictio's data.
 */
export async function saveEntry(
  values: unknown,
  entryId?: string,
): Promise<{ ok: true } | EntryFailure> {
  const parsed = entrySchema.safeParse(values);
  if (!parsed.success) {
    const { properties } = z.treeifyError(parsed.error);
    if (!properties) return noFieldAtFault;
    return {
      ok: false,
      error: "invalid",
      fields: {
        glossaryId: properties.glossaryId?.errors[0],
        term: properties.term?.errors[0],
        translations: itemErrors(properties.translations),
        exampleSentences: itemErrors(properties.exampleSentences),
        note: properties.note?.errors[0],
        tags: itemErrors(properties.tags),
      },
    };
  }

  const { glossaryId, term } = parsed.data;
  const entry = { ...parsed.data, termKey: caseKey(term) };
  let isFirst = false;
  try {
    const db = await openDatabase();
    const sameTerm = await db.transaction(
      "rw",
      db.glossaries,
      db.entries,
      db.settings,
      async () => {
        const { termKey } = entry;
        const existing = await db.entries.get({ glossaryId, termKey });
        if (existing && existing.id !== entryId) return existing;

        if (entryId !== undefined) {
          // Deleted in another tab, it stays deleted.
          const edited = await db.entries.get(entryId);
          if (edited?.glossaryId !== glossaryId) {
            throw new Error("The entry is gone from its glossary");
          }
          await db.entries.put({ ...entry, id: entryId });
          return undefined;
        }

        // Another tab may have deleted it, and nothing would show or delete the
        // entry then.
        if (!(await db.glossaries.get(glossaryId))) {
          throw new Error("The entry's glossary is gone");
        }
        isFirst = (await db.entries.count()) === 0;
        await db.entries.add({ ...entry, id: crypto.randomUUID() });
        await db.settings.put({ key: "lastGlossaryId", value: glossaryId });
        return undefined;
      },
    );
    if (sameTerm) {
      return {
        ok: false,
        error: "duplicate-term",
        glossaryId,
        existingEntryId: sameTerm.id,
      };
    }
  } catch {
    return { ok: false, error: "storage-failed" };
  }
  // Not waited for: Firefox asks the person, who may take their time.
  if (isFirst) void askToPersist();
  return { ok: true };
}

/**
 * Deletes an entry and returns it as it was, for `restoreEntry`. Undefined if
 * another tab had already deleted it.
 */
export async function deleteEntry(
  id: string,
): Promise<
  | { ok: true; entry: Entry | undefined }
  | { ok: false; error: "storage-failed" }
> {
  try {
    const db = await openDatabase();
    const entry = await db.transaction("rw", db.entries, async () => {
      const stored = await db.entries.get(id);
      await db.entries.delete(id);
      return stored;
    });
    return { ok: true, entry };
  } catch {
    return { ok: false, error: "storage-failed" };
  }
}

/** Why a deleted entry wasn't put back. */
export type RestoreFailure =
  "duplicate-term" | "missing-glossary" | "storage-failed";

/**
 * Puts a deleted entry back as it was, id included. Like a new entry, it needs
 * its glossary, and a term that no other entry has taken meanwhile.
 */
export async function restoreEntry(
  entry: Entry,
): Promise<{ ok: true } | { ok: false; error: RestoreFailure }> {
  const { glossaryId, term } = entry;
  const termKey = caseKey(term);
  try {
    const db = await openDatabase();
    const failure = await db.transaction(
      "rw",
      db.glossaries,
      db.entries,
      async () => {
        if (!(await db.glossaries.get(glossaryId))) return "missing-glossary";
        if (await db.entries.get({ glossaryId, termKey })) {
          return "duplicate-term";
        }
        await db.entries.add({ ...entry, termKey });
        return undefined;
      },
    );
    return failure ? { ok: false, error: failure } : { ok: true };
  } catch {
    return { ok: false, error: "storage-failed" };
  }
}

/** The version of the data, as stored and as exported. */
const DATA_VERSION = MIGRATIONS.length + 1;

/**
 * An exported file. Its records are those that are stored, without what only
 * this database needs: their ids and index keys.
 */
type ExportFile = {
  version: number;
  glossaries: FileGlossary[];
};

/** A glossary with its entries, as a file has it. */
export type FileGlossary = Omit<GlossaryRecord, "id"> & {
  entries: Omit<Entry, "id" | "glossaryId">[];
};

/** The glossaries of a file, under every rule that saving them one by one has. */
const fileGlossariesSchema: z.ZodType<FileGlossary[]> = z
  .array(
    newGlossarySchema.safeExtend({
      tint: z.enum(TINTS),
      entries: z
        .array(entrySchema.omit({ glossaryId: true }))
        .refine((entries) => areUnique(entries.map(({ term }) => term))),
    }),
  )
  .refine((glossaries) => areUnique(glossaries.map(({ name }) => name)));

function areUnique(texts: string[]) {
  return new Set(texts.map(caseKey)).size === texts.length;
}

/**
 * Every glossary with its entries, as the text of a file. The same data always
 * gives the same text.
 */
export async function buildExport(): Promise<
  { ok: true; text: string } | { ok: false; error: "storage-failed" }
> {
  try {
    const db = await openDatabase();
    // One transaction, so that no write comes between its reads.
    const file = await db.transaction(
      "r",
      db.glossaries,
      db.entries,
      async (): Promise<ExportFile> => {
        const glossaries = await db.glossaries.toArray();
        const exported: ExportFile["glossaries"] = [];
        for (const glossary of glossaries.sort(compareGlossaries)) {
          const entries = await db.entries
            .where({ glossaryId: glossary.id })
            .toArray();
          exported.push({
            name: glossary.name,
            firstLanguage: glossary.firstLanguage,
            destinationLanguage: glossary.destinationLanguage,
            tint: glossary.tint,
            entries: entries.sort(compareEntries).map((entry) => ({
              term: entry.term,
              translations: entry.translations,
              exampleSentences: entry.exampleSentences,
              note: entry.note,
              tags: entry.tags,
            })),
          });
        }
        return { version: DATA_VERSION, glossaries: exported };
      },
    );
    return { ok: true, text: JSON.stringify(file, null, 2) };
  } catch {
    return { ok: false, error: "storage-failed" };
  }
}

/** What files of every data version have, and those of other apps don't. */
const anyFileSchema = z.object({
  version: z.int().min(1),
  glossaries: z.array(z.unknown()),
});

/** What a migration can count on. */
const migratableSchema: z.ZodType<GlossaryData[]> = z.array(
  z.looseObject({
    name: z.string(),
    entries: z.array(z.looseObject({ term: z.string() })),
  }),
);

/**
 * Why a file can't be imported:
 *
 * - `not-dictio`: it isn't a dictio file, or is too damaged to tell.
 * - `newer`: this code is older than the dictio that exported it.
 * - `invalid`: something in it breaks a rule that glossaries or entries have.
 */
export type FileFailure = "not-dictio" | "newer" | "invalid";

/**
 * Reads the text of an exported file, also one from an older dictio, and checks
 * all of it. Changes nothing: that is for `replaceAll`.
 */
export function parseFile(
  text: string,
):
  { ok: true; glossaries: FileGlossary[] } | { ok: false; error: FileFailure } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "not-dictio" };
  }
  const file = anyFileSchema.safeParse(json);
  if (!file.success) return { ok: false, error: "not-dictio" };
  const { version, glossaries } = file.data;
  if (version > DATA_VERSION) return { ok: false, error: "newer" };

  try {
    const migrated = MIGRATIONS.slice(version - 1).reduce(
      (data, migration) => migration(data),
      migratableSchema.parse(glossaries),
    );
    return { ok: true, glossaries: fileGlossariesSchema.parse(migrated) };
  } catch {
    // A migration can fail too, on a field that isn't what it should be.
    return { ok: false, error: "invalid" };
  }
}

/**
 * Replaces every glossary and entry with those of a file, or nothing if any of
 * it fails. They get new ids. Settings are kept. The first entries ask the
 * browser to keep dictio's data, as a first new entry does.
 */
export async function replaceAll(
  glossaries: FileGlossary[],
): Promise<{ ok: true } | { ok: false; error: "storage-failed" }> {
  let areFirst = false;
  try {
    const db = await openDatabase();
    const records = toRecords(glossaries);
    await db.transaction("rw", db.glossaries, db.entries, async () => {
      areFirst = records.entries.length > 0 && (await db.entries.count()) === 0;
      await db.glossaries.clear();
      await db.entries.clear();
      await db.glossaries.bulkAdd(records.glossaries);
      await db.entries.bulkAdd(records.entries);
    });
  } catch {
    return { ok: false, error: "storage-failed" };
  }
  // Not waited for, as in saveEntry.
  if (areFirst) void askToPersist();
  return { ok: true };
}

/** The records that these glossaries and their entries are stored as. */
function toRecords(fileGlossaries: FileGlossary[]) {
  const glossaries: StoredGlossary[] = [];
  const entries: StoredEntry[] = [];
  for (const { entries: fileEntries, ...glossary } of fileGlossaries) {
    const id = crypto.randomUUID();
    glossaries.push({ ...glossary, id, nameKey: caseKey(glossary.name) });
    for (const entry of fileEntries) {
      entries.push({
        ...entry,
        id: crypto.randomUUID(),
        glossaryId: id,
        termKey: caseKey(entry.term),
      });
    }
  }
  return { glossaries, entries };
}

/** Records the day of an export, once its file has been downloaded. */
export function recordExport(date: CalendarDate) {
  return saveSetting({
    key: "lastExport",
    value: { date, at: Date.now() },
  });
}

/** Keeps the export reminder away until this day. */
export function snoozeExportReminder(until: CalendarDate) {
  return saveSetting({ key: "exportReminderSnoozedUntil", value: until });
}

async function saveSetting(
  setting: Setting,
): Promise<{ ok: true } | { ok: false; error: "storage-failed" }> {
  try {
    const db = await openDatabase();
    await db.settings.put(setting);
    return { ok: true };
  } catch {
    return { ok: false, error: "storage-failed" };
  }
}

/** A list's own error, at its first item, or those of its items. */
function itemErrors(
  list: { errors: string[]; items?: { errors: string[] }[] } | undefined,
) {
  return list?.errors[0]
    ? [list.errors[0]]
    : list?.items?.map(({ errors }) => errors[0]);
}

/** Asks the browser not to clear dictio's data when it runs out of space. */
async function askToPersist() {
  try {
    await navigator.storage.persist();
  } catch {
    // The browser can't, or won't. The entry is saved either way.
  }
}

/** What texts that differ only in case have in common. */
function caseKey(text: string) {
  return text.toLowerCase();
}

/** The name's index is the only one a glossary can break. */
function failedSave(error: unknown): GlossaryFailure {
  return {
    ok: false,
    error:
      error instanceof Dexie.ConstraintError
        ? "duplicate-name"
        : "storage-failed",
  };
}
