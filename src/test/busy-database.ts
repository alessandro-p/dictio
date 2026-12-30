import { Dexie } from "dexie";

/** Another tab writing to a table, which makes other writes to it wait. */
export async function keepDatabaseBusy(
  table: "glossaries" | "entries" = "glossaries",
) {
  const { started, finish } = await queueWrite(table);
  await started;
  return finish;
}

/**
 * Has a delete go through but not the reads that follow it, so that the screen
 * still lists the deleted entry until this is finished.
 */
export async function holdListAfterDelete(pressDelete: () => Promise<void>) {
  const finishWriteBefore = await keepDatabaseBusy("entries");
  await pressDelete();
  // Queued between the delete and the reads that only start once it is done.
  const { started, finish } = await queueWrite("entries");
  finishWriteBefore();
  await started;
  return finish;
}

async function queueWrite(table: "glossaries" | "entries") {
  const otherTab = new Dexie("dictio");
  await otherTab.open();
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  const started = new Promise<void>((resolve) => {
    void otherTab
      .transaction("rw", table, async () => {
        await otherTab.table(table).count();
        resolve();
        await Dexie.waitFor(finished);
      })
      .then(() => otherTab.close());
  });
  return { started, finish };
}
