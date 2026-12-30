/**
 * Leaves dictio's database on disk as a test needs it, without the storage
 * module: opens it at the given version, runs the upgrade, then closes it.
 */
export function seedDatabase(
  version: number,
  upgrade: (database: IDBDatabase) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("dictio", version);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = () => upgrade(request.result);
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
  });
}

/** The stores of this code's own schema, empty. */
export function createStores(database: IDBDatabase) {
  const glossaries = database.createObjectStore("glossaries", {
    keyPath: "id",
  });
  glossaries.createIndex("nameKey", "nameKey", { unique: true });
  const entries = database.createObjectStore("entries", { keyPath: "id" });
  entries.createIndex("glossaryId", "glossaryId");
  entries.createIndex("tags", "tags", { multiEntry: true });
  entries.createIndex("[glossaryId+termKey]", ["glossaryId", "termKey"], {
    unique: true,
  });
  database.createObjectStore("settings", { keyPath: "key" });
  return { glossaries, entries };
}

/** An entry with only a term and a translation, as it is stored. */
export function storedEntry(id: string, glossaryId: string, term: string) {
  return {
    id,
    glossaryId,
    term,
    termKey: term,
    translations: ["translation"],
    exampleSentences: [],
    note: "",
    tags: [],
  };
}
