"use client";

import { useState } from "react";

import { EntryForm } from "@/components/entry-form";
import { FormField } from "@/components/form-field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { Glossary } from "@/lib/storage";

/** Adds an entry to a glossary the person chooses. */
export function NewEntryForm({
  glossaries,
  lastGlossaryId,
}: {
  glossaries: Glossary[];
  /** The glossary to start with, if it's still one of them. */
  lastGlossaryId: string | null;
}) {
  const [glossaryId, setGlossaryId] = useState(lastGlossaryId);
  const glossary = glossaries.find(({ id }) => id === glossaryId);

  return (
    <EntryForm
      sheet="new-entry"
      glossary={glossary}
      glossaryPicker={(error) => (
        <FormField label="Glossary" error={error}>
          {(control) => (
            <NativeSelect
              value={glossary?.id ?? ""}
              onChange={(event) => setGlossaryId(event.target.value)}
              {...control}
            >
              <NativeSelectOption value="">
                Choose a glossary
              </NativeSelectOption>
              {glossaries.map(({ id, name }) => (
                <NativeSelectOption key={id} value={id}>
                  {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </FormField>
      )}
    />
  );
}
