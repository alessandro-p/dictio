/**
 * An entry of any data version. Stored ones also have what files leave out,
 * such as ids.
 */
export type EntryData = { term: string; [field: string]: unknown };

/** A glossary of any data version, with its entries. */
export type GlossaryData = {
  name: string;
  entries: EntryData[];
  [field: string]: unknown;
};

/**
 * Takes the data from one version to the next, without changing what it is
 * given. It keeps the fields that it doesn't know. An old file is only checked
 * afterwards, so its fields can hold anything, and an error refuses the file.
 */
export type Migration = (glossaries: GlossaryData[]) => GlossaryData[];

/**
 * Every migration there has been, the one from data version 1 first. Adding one
 * at the end is all it takes to raise the data version: stored data goes through
 * it when dictio next opens, and an older file when it is imported.
 */
export const MIGRATIONS: readonly Migration[] = [];
