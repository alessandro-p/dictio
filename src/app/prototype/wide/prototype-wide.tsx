"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PlaygroundBanner } from "@/components/playground-banner";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { SAMPLE, type Data, type Screen } from "../screens/data";
import type { Nav, Store } from "../screens/shared";
import { VariantD } from "../screens/variant-d";
import { BrandContext } from "../identity/brand";
import { tint, Wordmark } from "./parts";
import * as A from "./variant-a";
import * as B from "./variant-b";
import * as C from "./variant-c";

const VARIANTS = [
  { key: "A", name: A.name, View: A.VariantA },
  { key: "B", name: B.name, View: B.VariantB },
  { key: "C", name: C.name, View: C.VariantC },
];

const WIDE = "(min-width: 768px)";

export function PrototypeWide() {
  const key = useSearchParams().get("variant") ?? "A";
  const variant = VARIANTS.find((v) => v.key === key) ?? VARIANTS[0];
  const [dark, setDark] = useState(false);
  const [data, setData] = useState<Data>(SAMPLE);
  const [stack, setStack] = useState<Screen[]>([{ name: "glossaries" }]);
  const wide = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => undefined,
  );

  if (!variant || wide === undefined) return null;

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

  return (
    <div
      data-identity="C"
      className={`fixed inset-0 flex flex-col bg-background text-foreground ${dark ? "dark" : ""}`}
    >
      <PlaygroundBanner />
      <div className="relative min-h-0 flex-1 [transform:translateZ(0)]">
        {wide ? (
          <variant.View store={store} nav={nav} />
        ) : (
          <BrandContext.Provider
            value={{ wordmark: <Wordmark />, glossaryStyle: tint }}
          >
            <VariantD store={store} nav={nav} />
          </BrandContext.Provider>
        )}
      </div>
      <div className="fixed right-3 bottom-3 z-50 flex gap-1">
        <Button
          size="xs"
          variant={dark ? "outline" : "default"}
          onClick={() => setDark(false)}
        >
          Light
        </Button>
        <Button
          size="xs"
          variant={dark ? "default" : "outline"}
          onClick={() => setDark(true)}
        >
          Dark
        </Button>
      </div>
      <PrototypeSwitcher
        variants={VARIANTS.map(({ key, name }) => ({ key, name }))}
        current={variant.key}
      />
    </div>
  );
}
