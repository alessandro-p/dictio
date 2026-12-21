"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { EMPTY, SAMPLE, screenUrl, type Data, type Screen } from "./data";
import type { Nav, Store } from "./shared";
import { VariantA, name as nameA } from "./variant-a";
import { VariantB, name as nameB } from "./variant-b";
import { VariantC, name as nameC } from "./variant-c";
import { VariantD, name as nameD } from "./variant-d";

const VARIANTS = [
  { key: "A", name: nameA, Component: VariantA },
  { key: "B", name: nameB, Component: VariantB },
  { key: "C", name: nameC, Component: VariantC },
  { key: "D", name: nameD, Component: VariantD },
];

export function PrototypeScreens() {
  const key = useSearchParams().get("variant") ?? "D";
  const variant = VARIANTS.find((v) => v.key === key) ?? VARIANTS[0];
  const [data, setData] = useState<Data>(SAMPLE);
  const [stack, setStack] = useState<Screen[]>([{ name: "glossaries" }]);
  const [run, setRun] = useState(0);

  if (!variant) return null;

  const store: Store = {
    data,
    saveEntry: (entry) =>
      setData((d) => ({
        ...d,
        entries: [...d.entries.filter((x) => x.id !== entry.id), entry],
      })),
    deleteEntry: (id) =>
      setData((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== id) })),
    saveGlossary: (glossary) =>
      setData((d) => ({
        ...d,
        glossaries: [
          ...d.glossaries.filter((x) => x.id !== glossary.id),
          glossary,
        ],
      })),
    deleteGlossary: (id) =>
      setData((d) => ({
        glossaries: d.glossaries.filter((x) => x.id !== id),
        entries: d.entries.filter((x) => x.glossaryId !== id),
      })),
  };
  const nav: Nav<Screen> = {
    stack,
    push: (s) => setStack((xs) => [...xs, s]),
    pop: () => setStack((xs) => (xs.length > 1 ? xs.slice(0, -1) : xs)),
    reset: (s) => setStack([s]),
  };
  const restart = (next: Data, screen: Screen) => {
    setData(next);
    setStack([screen]);
    setRun((n) => n + 1);
  };
  const top = stack.at(-1) ?? { name: "glossaries" };
  const { Component } = variant;

  return (
    <div className="flex flex-1 flex-col items-center gap-3 bg-muted/40 py-4 pb-20">
      <div className="flex w-full max-w-sm flex-col gap-2 px-3 text-xs">
        <code className="truncate rounded bg-background px-2 py-1">
          URL: {screenUrl(top)}
        </code>
        <div className="flex flex-wrap gap-1">
          <Button
            size="xs"
            variant="outline"
            onClick={() => restart(SAMPLE, { name: "glossaries" })}
          >
            Sample data
          </Button>
          <Button
            size="xs"
            variant="outline"
            onClick={() => restart(EMPTY, { name: "glossaries" })}
          >
            First visit (empty)
          </Button>
          <Button
            size="xs"
            variant="outline"
            onClick={() => restart(data, { name: "missing" })}
          >
            Open a dead link
          </Button>
          <Button
            size="xs"
            variant="outline"
            onClick={() =>
              restart(data, { name: "glossary", id: "b72e-japanese" })
            }
          >
            Open an empty glossary
          </Button>
        </div>
      </div>
      <div className="h-[720px] w-full max-w-sm [transform:translateZ(0)] overflow-hidden border bg-background sm:rounded-3xl sm:shadow-lg">
        <Component key={`${variant.key}-${run}`} store={store} nav={nav} />
      </div>
      <PrototypeSwitcher
        variants={VARIANTS.map(({ key, name }) => ({ key, name }))}
        current={variant.key}
      />
    </div>
  );
}
