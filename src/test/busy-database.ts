import { Dexie } from "dexie";

/** Another tab writing to a table, which makes other writes to it wait. */
export async function keepDatabaseBusy(
  table: "glossaries" | "entries" = "glossaries",
) {
  const otherTab = new Dexie("dictio");
  await otherTab.open();
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  await new Promise<void>((resolve) => {
    void otherTab
      .transaction("rw", table, async () => {
        await otherTab.table(table).count();
        resolve();
        await Dexie.waitFor(finished);
      })
      .then(() => otherTab.close());
  });
  return finish;
}
