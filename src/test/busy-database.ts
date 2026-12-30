import { Dexie } from "dexie";

/** Another tab writing to the database, which makes other writes wait. */
export async function keepDatabaseBusy() {
  const otherTab = new Dexie("dictio");
  await otherTab.open();
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  await new Promise<void>((resolve) => {
    void otherTab
      .transaction("rw", "glossaries", async () => {
        await otherTab.table("glossaries").count();
        resolve();
        await Dexie.waitFor(finished);
      })
      .then(() => otherTab.close());
  });
  return finish;
}
