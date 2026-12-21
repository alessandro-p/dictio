"use client";

// PROTOTYPE (throwaway). Variant B: no home list. "/" opens the last glossary
// you used; a switcher in the title swaps glossary, search sits always in view
// and takes over the page while you type, entries expand in place, and Train
// is a sticky bottom button.

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { byName, entriesOf, type Screen } from "./data";
import {
  DataPanel,
  Empty,
  EntryDetail,
  EntryForm,
  GlossaryForm,
  MissingGlossary,
  SearchPanel,
  Training,
  type Nav,
  type Store,
} from "./shared";

export const name = "Last glossary first";

function Bar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="sticky top-0 z-10 flex h-12 items-center justify-between border-b bg-background px-4">
      <h1 className="font-semibold">{title}</h1>
      <Button variant="ghost" size="sm" onClick={onClose}>
        Close
      </Button>
    </header>
  );
}

export function VariantB({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [lastId, setLastId] = useState<string>();
  const [switcher, setSwitcher] = useState(false);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState<string>();

  const home = (id: string) => {
    setLastId(id);
    setSwitcher(false);
    nav.reset({ name: "glossary", id });
  };

  switch (screen.name) {
    case "entry-form": {
      const x = data.entries.find((y) => y.id === screen.entryId);
      return (
        <div className="h-full overflow-y-auto">
          <Bar title={x ? "Edit entry" : "New entry"} onClose={nav.pop} />
          <EntryForm
            store={store}
            glossaryId={screen.glossaryId}
            entry={x}
            onDone={nav.pop}
            onOpenExisting={(id) => {
              setOpen(id);
              nav.pop();
            }}
          />
        </div>
      );
    }
    case "glossary-form": {
      const g = data.glossaries.find((y) => y.id === screen.id);
      return (
        <div className="h-full overflow-y-auto">
          <Bar title={g ? "Edit glossary" : "New glossary"} onClose={nav.pop} />
          <GlossaryForm
            store={store}
            glossary={g}
            onDone={(id) => (g ? nav.pop() : home(id))}
            onDeleted={() => {
              setLastId(undefined);
              nav.reset({ name: "glossaries" });
            }}
          />
        </div>
      );
    }
    case "train": {
      const g = data.glossaries.find((y) => y.id === screen.glossaryId);
      return (
        <div className="flex h-full flex-col overflow-y-auto">
          <Bar title={g?.name ?? "Training"} onClose={nav.pop} />
          {g ? (
            <Training
              store={store}
              glossary={g}
              onExit={nav.pop}
              onOpenEntry={(id) => {
                setOpen(id);
                nav.pop();
              }}
            />
          ) : (
            <MissingGlossary onHome={() => nav.reset({ name: "glossaries" })} />
          )}
        </div>
      );
    }
    case "data":
      return (
        <div className="h-full overflow-y-auto">
          <Bar title="Your data" onClose={nav.pop} />
          <DataPanel />
        </div>
      );
    default:
      break;
  }

  const sorted = byName(data.glossaries);
  const missing = screen.name === "missing";
  const requested =
    screen.name === "glossary" ? screen.id : missing ? "dead" : lastId;
  const current =
    data.glossaries.find((x) => x.id === requested) ??
    (requested === undefined ? sorted[0] : undefined);

  if (data.glossaries.length === 0 && !missing)
    return (
      <div className="flex h-full flex-col justify-center">
        <Empty
          title="Start your first glossary"
          body="Pick the language you're learning and the one you translate into. dictio opens on your latest glossary from then on."
          action={
            <Button onClick={() => nav.push({ name: "glossary-form" })}>
              Create a glossary
            </Button>
          }
        />
      </div>
    );

  const entries = current ? entriesOf(data, current.id) : [];

  return (
    <div className="flex h-full flex-col">
      <header className="sticky top-0 z-10 flex flex-col gap-2 border-b bg-background p-3">
        <div className="flex items-center justify-between">
          <button
            className="flex items-center gap-1 text-lg font-semibold"
            aria-expanded={switcher}
            onClick={() => setSwitcher(!switcher)}
          >
            {current?.name ?? "Glossaries"} <span aria-hidden>▾</span>
          </button>
          {current && (
            <span className="text-xs text-muted-foreground">
              {current.from} → {current.to}
            </span>
          )}
        </div>
        <input
          type="search"
          placeholder="Search every glossary"
          className="w-full rounded-md border border-input bg-muted px-3 py-2 text-base"
          onFocus={() => setSearching(true)}
          readOnly
        />
      </header>

      {switcher && (
        <div className="border-b bg-muted/50 p-2">
          <ul className="flex flex-col">
            {sorted.map((g) => (
              <li key={g.id}>
                <button
                  className={`w-full rounded-md px-3 py-2 text-left ${g.id === current?.id ? "bg-background font-medium" : ""}`}
                  onClick={() => home(g.id)}
                >
                  {g.name}{" "}
                  <span className="text-xs text-muted-foreground">
                    {g.from} → {g.to} · {entriesOf(data, g.id).length}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2 px-1">
            <Button
              size="sm"
              onClick={() => nav.push({ name: "glossary-form" })}
            >
              + New glossary
            </Button>
            {current && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  nav.push({ name: "glossary-form", id: current.id })
                }
              >
                Edit “{current.name}”
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => nav.push({ name: "data" })}
            >
              Export / import
            </Button>
          </div>
        </div>
      )}

      {searching ? (
        <div className="flex-1 overflow-y-auto">
          <div className="flex justify-end px-4 pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearching(false)}
            >
              Close search
            </Button>
          </div>
          <SearchPanel
            store={store}
            onOpen={(hit) => {
              setSearching(false);
              setOpen(hit.entry.id);
              home(hit.entry.glossaryId);
            }}
          />
        </div>
      ) : !current ? (
        <MissingGlossary onHome={() => sorted[0] && home(sorted[0].id)} />
      ) : (
        <>
          <div className="flex-1 overflow-y-auto">
            {entries.length === 0 ? (
              <Empty
                title="No entries yet"
                body={`Add a ${current.from} term and its ${current.to} translations.`}
              />
            ) : (
              <ul className="divide-y">
                {entries.map((x) => (
                  <li key={x.id}>
                    <button
                      className="flex w-full items-baseline justify-between gap-2 p-4 text-left"
                      aria-expanded={open === x.id}
                      onClick={() => setOpen(open === x.id ? undefined : x.id)}
                    >
                      <span className="font-medium">{x.term}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {x.translations[0]}
                      </span>
                    </button>
                    {open === x.id && (
                      <div className="bg-muted/40 pb-3">
                        <EntryDetail entry={x} />
                        <Button
                          variant="outline"
                          size="sm"
                          className="ml-4"
                          onClick={() =>
                            nav.push({
                              name: "entry-form",
                              glossaryId: current.id,
                              entryId: x.id,
                            })
                          }
                        >
                          Edit
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2 border-t bg-background p-3">
            <Button
              size="lg"
              disabled={entries.length === 0}
              onClick={() =>
                nav.push({ name: "train", glossaryId: current.id })
              }
            >
              Train {entries.length} terms
            </Button>
            <Button
              size="lg"
              variant="outline"
              aria-label="Add entry"
              onClick={() =>
                nav.push({ name: "entry-form", glossaryId: current.id })
              }
            >
              + Add
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
