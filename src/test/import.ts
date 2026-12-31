import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

import { press } from "@/test/entry-form";

/** A file on the person's device. */
export function deviceFile(
  content: string | Uint8Array,
  name = "dictio-2026-03-05.json",
) {
  // Copied, so that its buffer has these bytes and no others.
  const bytes = new Uint8Array(
    typeof content === "string" ? new TextEncoder().encode(content) : content,
  );
  const file = new File([bytes], name, { type: "application/json" });
  // jsdom's File has no arrayBuffer().
  return Object.assign(file, {
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  });
}

/** Presses Import, and picks this file in the file picker that it opens. */
export async function chooseFile(user: UserEvent, file: File) {
  const picker = await openFilePicker(user);
  await user.upload(picker, file);
}

async function openFilePicker(user: UserEvent) {
  let picker: HTMLInputElement | undefined;
  const followClick = ({ target }: MouseEvent) => {
    if (target instanceof HTMLInputElement && target.type === "file") {
      picker = target;
    }
  };
  document.addEventListener("click", followClick, true);
  await press(user, "Import");
  document.removeEventListener("click", followClick, true);
  if (!picker) throw new Error("Import opened no file picker");
  return picker;
}

const TITLE = "Replace everything with this file?";

/** The confirmation that a file chosen for import leads to. */
export function findConfirmation() {
  return screen.findByRole("alertdialog", { name: TITLE });
}

export function queryConfirmation() {
  return screen.queryByRole("alertdialog", { name: TITLE });
}

/** Chooses a file and confirms that it replaces everything. */
export async function importFile(user: UserEvent, file: File) {
  await chooseFile(user, file);
  const confirmation = await findConfirmation();
  await user.click(
    within(confirmation).getByRole("button", { name: "Replace everything" }),
  );
}

type FileEntry = { term: string } & Record<string, unknown>;

/** A glossary as a dictio file has it, valid unless told otherwise. */
export function fileGlossary({
  entries = [],
  ...fields
}: Record<string, unknown> & {
  entries?: FileEntry[];
} = {}) {
  return {
    name: "Trip to Rome",
    firstLanguage: "it",
    destinationLanguage: "en",
    tint: "coral",
    entries: entries.map((entry) => ({
      translations: ["translation"],
      exampleSentences: [],
      note: "",
      tags: [],
      ...entry,
    })),
    ...fields,
  };
}

/** The text of a dictio file with these glossaries. */
export function dictioFile(glossaries: unknown[], version: unknown = 1) {
  return JSON.stringify({ version, glossaries });
}
