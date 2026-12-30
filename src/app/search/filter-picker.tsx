"use client";

import { useLayoutEffect, useRef, useState } from "react";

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
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  /** What the field reads: the choice, or what is typed to find another. */
  const [text, setText] = useState(value ?? "");

  /** Has what is typed next replace the choice, rather than add to it. */
  function selectChoice(input: HTMLInputElement) {
    if (input.value === value) input.select();
  }

  // Focus stays in the field after choosing.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!isOpen && input && input === document.activeElement) {
      selectChoice(input);
    }
  });

  return (
    <Combobox
      items={options}
      value={value ?? null}
      onValueChange={(chosen, { reason }) => {
        // Erasing a search for another option leaves the choice. Erasing the
        // choice itself clears it.
        if (reason === "input-clear" && text !== value) return;
        onChange(chosen ?? undefined);
      }}
      onInputValueChange={setText}
      open={isOpen}
      onOpenChange={setIsOpen}
      autoHighlight
    >
      <ComboboxInput
        ref={inputRef}
        aria-label={label}
        placeholder={placeholder}
        clearLabel={`Clear ${label.toLowerCase()} filter`}
        onMouseUp={(event) => {
          // Or Chromium drops a selection that was pressed on, after this.
          event.preventDefault();
          selectChoice(event.currentTarget);
        }}
        onKeyDown={(event) => {
          // Base UI closes the list once something else gets focus, which
          // nothing does on a Tab past the page's last stop.
          if (event.key === "Tab") setIsOpen(false);
        }}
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
