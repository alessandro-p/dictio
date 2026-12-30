"use client";

import { useRef } from "react";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

/** Narrows the search to one of many options, which typing finds. */
export function FilterPicker({
  label,
  placeholder,
  emptyText,
  options,
  value,
  onChange,
}: {
  /** What is chosen, such as "Tag". */
  label: string;
  /** Says what is searched while nothing is chosen. */
  placeholder: string;
  /** Said when no option has the text typed. */
  emptyText: string;
  /** Each a different text. */
  options: string[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <Combobox
      items={options}
      value={value ?? null}
      onValueChange={(chosen) => onChange(chosen ?? undefined)}
      autoHighlight
    >
      <ComboboxInput
        aria-label={label}
        placeholder={placeholder}
        clearLabel={`Clear ${label.toLowerCase()} filter`}
      />
      {/* Keeps the options inside the page's <main>, for people who go from one
          landmark to the next. */}
      <div ref={containerRef} className="absolute" />
      <ComboboxContent container={containerRef}>
        <ComboboxEmpty>{emptyText}</ComboboxEmpty>
        <ComboboxList>
          {(option: string) => (
            <ComboboxItem key={option} value={option}>
              {option}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
