"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { FormField, type ControlProps } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { MAX_LIST_ITEMS } from "@/lib/storage";

type Item = { key: number; initialText: string };

/**
 * A list of texts that can grow, shrink and change order. Each has a control
 * of its own, all of them with the list's name, so a form's data holds them in
 * the order they are shown.
 */
export function ListField({
  name,
  label,
  itemLabel,
  initialTexts,
  isRequired = false,
  errors,
  children,
}: {
  name: string;
  label: string;
  /** What one of them is called, such as "Tag". */
  itemLabel: string;
  initialTexts: string[];
  /** Keeps at least one item. */
  isRequired?: boolean;
  /** The last save's error for each item, by position. */
  errors: (string | undefined)[] | undefined;
  children: (
    control: ControlProps & { name: string; defaultValue: string },
  ) => React.ReactNode;
}) {
  const [items, setItems] = useState<Item[]>(() => {
    const texts = isRequired && initialTexts.length === 0 ? [""] : initialTexts;
    return texts.map((initialText, key) => ({ key, initialText }));
  });
  const nextKey = useRef(items.length);
  const listRef = useRef<HTMLFieldSetElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  // An error stays with its item when that one moves, so it is kept with the
  // order the items had when it came.
  const [failed, setFailed] = useState({ errors, items });
  if (errors !== failed.errors) setFailed({ errors, items });
  const errorOf = (item: Item) =>
    failed.errors?.[failed.items.findIndex(({ key }) => key === item.key)];

  const itemName = itemLabel.toLowerCase();

  function add() {
    const key = nextKey.current++;
    // Now, so that the new item is there to focus.
    flushSync(() => setItems([...items, { key, initialText: "" }]));
    const controls =
      listRef.current?.querySelectorAll<HTMLElement>("input, textarea");
    controls?.[items.length]?.focus();
  }

  function remove(item: Item) {
    flushSync(() => setItems(items.filter((other) => other !== item)));
    // The button that had focus is gone.
    addRef.current?.focus();
  }

  function move(item: Item, to: number) {
    const others = items.filter((other) => other !== item);
    setItems([...others.slice(0, to), item, ...others.slice(to)]);
  }

  return (
    <FieldSet ref={listRef}>
      <FieldLegend variant="label">{label}</FieldLegend>
      {items.map((item, index) => (
        <FormField
          key={item.key}
          label={`${itemLabel} ${index + 1}`}
          error={errorOf(item)}
          actions={
            <>
              {items.length > 1 && (
                <>
                  <ItemButton
                    label={`Move ${itemName} ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => move(item, index - 1)}
                  >
                    <ArrowUpIcon />
                  </ItemButton>
                  <ItemButton
                    label={`Move ${itemName} ${index + 1} down`}
                    disabled={index === items.length - 1}
                    onClick={() => move(item, index + 1)}
                  >
                    <ArrowDownIcon />
                  </ItemButton>
                </>
              )}
              {(items.length > 1 || !isRequired) && (
                <ItemButton
                  label={`Remove ${itemName} ${index + 1}`}
                  onClick={() => remove(item)}
                >
                  <XIcon />
                </ItemButton>
              )}
            </>
          }
        >
          {(control) =>
            children({ ...control, name, defaultValue: item.initialText })
          }
        </FormField>
      ))}
      {items.length < MAX_LIST_ITEMS ? (
        <Button ref={addRef} variant="outline" onClick={add}>
          <PlusIcon />
          Add {itemName}
        </Button>
      ) : (
        <FieldDescription>
          An entry can have up to {MAX_LIST_ITEMS} {label.toLowerCase()}.
        </FieldDescription>
      )}
    </FieldSet>
  );
}

function ItemButton({
  label,
  ...props
}: { label: string } & Pick<
  React.ComponentProps<typeof Button>,
  "children" | "disabled" | "onClick"
>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      // An item that reaches the end of the list leaves its button disabled,
      // which mustn't cost the person their place.
      focusableWhenDisabled
      className="text-foreground data-disabled:opacity-50"
      {...props}
    />
  );
}
