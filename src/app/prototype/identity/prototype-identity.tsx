"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PlaygroundBanner } from "@/components/playground-banner";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { SAMPLE, type Data, type Screen } from "../screens/data";
import type { Nav, Store } from "../screens/shared";
import { VariantD } from "../screens/variant-d";
import { BrandContext } from "./brand";
import { DIRECTIONS } from "./directions";
import { LOGOS } from "./logos";

const SWATCHES = [
  "background",
  "card",
  "muted",
  "border",
  "foreground",
  "muted-foreground",
  "primary",
  "destructive",
];

export function PrototypeIdentity() {
  const key = useSearchParams().get("variant") ?? "A";
  const direction = DIRECTIONS.find((d) => d.key === key) ?? DIRECTIONS[0];
  const [dark, setDark] = useState(false);
  const [logoKey, setLogoKey] = useState<string>();
  const [data, setData] = useState<Data>(SAMPLE);
  const [stack, setStack] = useState<Screen[]>([{ name: "glossaries" }]);
  const inBrowser = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  if (!direction || !inBrowser) return null;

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
  const themed = {
    "data-identity": direction.key,
    className: dark ? "dark" : undefined,
  };
  const logo =
    direction.key === "C" ? LOGOS.find((l) => l.key === logoKey) : undefined;
  const Icon = logo?.Mark ?? direction.Icon;
  const brand = logo
    ? {
        ...direction.brand,
        wordmark: (
          <span className="flex items-center gap-2">
            <logo.Mark size={30} />
            dictio
          </span>
        ),
      }
    : direction.brand;

  return (
    <div className="flex flex-1 flex-col items-center gap-3 bg-muted/40 py-4 pb-20">
      <div className="flex w-full max-w-sm flex-col gap-2 px-3 text-xs">
        <p>
          <strong>
            {direction.key}. {direction.name}:
          </strong>{" "}
          {direction.summary}
        </p>
        <div className="flex gap-1">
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
      </div>

      <div {...themed}>
        <div className="flex w-[24rem] max-w-[100vw] flex-col gap-3 rounded-xl border bg-background p-3 text-foreground">
          <div className="flex flex-wrap gap-1.5">
            {SWATCHES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-0.5">
                <span
                  className="size-8 rounded-md border"
                  style={{ background: `var(--${s})` }}
                />
                <span className="w-10 truncate text-center text-[9px] text-muted-foreground">
                  {s}
                </span>
              </div>
            ))}
          </div>
          <div>
            <p className="text-2xl font-semibold">echar de menos</p>
            <p>to miss</p>
            <p className="text-sm text-muted-foreground italic">
              Te echo de menos.
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {direction.type}
            </p>
          </div>
          <div className="flex items-end gap-4">
            <figure className="flex flex-col items-center gap-1">
              <Icon size={96} />
              <figcaption className="text-[10px] text-muted-foreground">
                App icon
              </figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-1">
              <Icon size={48} />
              <figcaption className="text-[10px] text-muted-foreground">
                Home screen
              </figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5 rounded-t-md border border-b-0 bg-muted px-2 py-1 text-xs">
                <Icon size={16} /> dictio
              </div>
              <div className="flex items-center gap-1">
                <Icon size={32} />
                <Icon size={16} />
              </div>
              <figcaption className="text-[10px] text-muted-foreground">
                Favicon
              </figcaption>
            </figure>
          </div>
        </div>
      </div>

      {direction.key === "C" && (
        <div {...themed}>
          <div className="flex w-[24rem] max-w-[100vw] flex-col gap-2 rounded-xl border bg-background p-3 text-foreground">
            <p className="text-sm font-semibold">
              Logo candidates: tap one to use it
            </p>
            <button
              className={`rounded-lg border p-2 text-left text-xs ${logoKey ? "" : "ring-2 ring-primary"}`}
              onClick={() => setLogoKey(undefined)}
            >
              0. The d in a bubble (current)
            </button>
            {LOGOS.map((l) => (
              <button
                key={l.key}
                className={`flex items-center gap-3 rounded-lg border p-2 text-left ${l.key === logoKey ? "ring-2 ring-primary" : ""}`}
                onClick={() => setLogoKey(l.key)}
              >
                <l.Mark size={56} />
                <span className="flex items-end gap-1">
                  <l.Mark size={32} />
                  <l.Mark size={16} />
                </span>
                <span className="flex-1 text-xs">
                  <strong className="block text-sm">
                    {l.key}. {l.name}
                  </strong>
                  {l.idea}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        {...themed}
        className={`flex h-[720px] w-full max-w-sm [transform:translateZ(0)] flex-col overflow-hidden border bg-background text-foreground sm:rounded-3xl sm:shadow-lg ${themed.className ?? ""}`}
      >
        <PlaygroundBanner />
        <div className="min-h-0 flex-1">
          <BrandContext.Provider value={brand}>
            <VariantD store={store} nav={nav} />
          </BrandContext.Provider>
        </div>
      </div>

      <PrototypeSwitcher
        variants={DIRECTIONS.map(({ key, name }) => ({ key, name }))}
        current={direction.key}
      />
    </div>
  );
}
