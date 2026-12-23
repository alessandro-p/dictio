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
