"use client";

// PROTOTYPE (throwaway). Variant C: a home hub with a card per glossary and
// its actions on the card. Entries, entry forms and glossary forms open as
// bottom sheets over the page, so the URL stays put while a sheet is open.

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

export const name = "Hub and sheets";

type Sheet =
  | { kind: "entry"; id: string }
  | { kind: "entry-form"; glossaryId: string; entryId?: string }
  | { kind: "glossary-form"; id?: string };

function Top({
  title,
  onBack,
  action,
}: {
  title: string;
  onBack: () => void;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b bg-background px-2">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← Home
      </Button>
      <h1 className="flex-1 truncate font-semibold">{title}</h1>
      {action}
    </header>
  );
}

export function VariantC({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [sheet, setSheet] = useState<Sheet>();
  const goHome = () => nav.reset({ name: "glossaries" });

  let page: React.ReactNode;
  switch (screen.name) {
    case "glossary": {
      const g = data.glossaries.find((x) => x.id === screen.id);
      if (!g) {
        page = <MissingGlossary onHome={goHome} />;
        break;
      }
      const entries = entriesOf(data, g.id);
      page = (
        <>
          <Top
            title={g.name}
            onBack={goHome}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSheet({ kind: "glossary-form", id: g.id })}
              >
                ⋯
              </Button>
            }
          />
          {entries.length === 0 ? (
            <Empty
              title="No entries yet"
              body={`Add a ${g.from} term and its ${g.to} translations.`}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-2 p-3">
              {entries.map((x) => (
                <li key={x.id}>
                  <button
                    className="flex h-full w-full flex-col items-start rounded-lg border p-3 text-left"
                    onClick={() => setSheet({ kind: "entry", id: x.id })}
                  >
                    <span className="font-medium">{x.term}</span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">
                      {x.translations.join(", ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button
            size="lg"
            className="fixed right-4 bottom-20 z-20 rounded-full shadow-lg"
            onClick={() => setSheet({ kind: "entry-form", glossaryId: g.id })}
          >
            + Entry
          </Button>
        </>
      );
      break;
    }
    case "train": {
      const g = data.glossaries.find((x) => x.id === screen.glossaryId);
      page = g ? (
        <>
          <Top title={`Training · ${g.name}`} onBack={nav.pop} />
          <Training
            store={store}
            glossary={g}
            onExit={nav.pop}
            onOpenEntry={(id) => setSheet({ kind: "entry", id })}
          />
        </>
      ) : (
        <MissingGlossary onHome={goHome} />
      );
      break;
    }
    case "search":
      page = (
        <>
          <Top title="Search" onBack={nav.pop} />
          <SearchPanel
            store={store}
            onOpen={(hit) => setSheet({ kind: "entry", id: hit.entry.id })}
          />
        </>
      );
      break;
    case "data":
      page = (
        <>
          <Top title="Your data" onBack={nav.pop} />
          <DataPanel />
        </>
      );
      break;
    case "missing":
      page = <MissingGlossary onHome={goHome} />;
      break;
    default:
      page = (
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">dictio</h1>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => nav.push({ name: "data" })}
            >
              Data
            </Button>
          </div>
          <button
            className="w-full rounded-full border bg-muted px-4 py-2.5 text-left text-muted-foreground"
            onClick={() => nav.push({ name: "search" })}
          >
            Search every glossary…
          </button>
          {data.glossaries.length === 0 ? (
            <Empty
              title="Welcome to dictio"
              body="Collect the terms you're learning, with their translations, and train on them. Everything stays in this browser."
              action={
                <Button onClick={() => setSheet({ kind: "glossary-form" })}>
                  Create a glossary
                </Button>
              }
            />
          ) : (
            <>
              {byName(data.glossaries).map((g) => {
                const n = entriesOf(data, g.id).length;
                return (
                  <section key={g.id} className="rounded-xl border">
                    <button
                      className="flex w-full flex-col items-start p-4 text-left"
                      onClick={() => nav.push({ name: "glossary", id: g.id })}
                    >
                      <span className="text-lg font-semibold">{g.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {g.from} → {g.to} · {n} {n === 1 ? "entry" : "entries"}
                      </span>
                    </button>
                    <div className="grid grid-cols-2 gap-2 border-t p-2">
                      <Button
                        disabled={n === 0}
                        onClick={() =>
                          nav.push({ name: "train", glossaryId: g.id })
                        }
                      >
                        Train
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          setSheet({ kind: "entry-form", glossaryId: g.id })
                        }
                      >
                        + Add entry
                      </Button>
                    </div>
                  </section>
                );
              })}
              <Button
                variant="outline"
                onClick={() => setSheet({ kind: "glossary-form" })}
              >
                + New glossary
              </Button>
            </>
          )}
        </div>
      );
  }

  let sheetBody: React.ReactNode;
  let sheetTitle = "";
  if (sheet?.kind === "entry") {
    const x = data.entries.find((y) => y.id === sheet.id);
    const g = data.glossaries.find((y) => y.id === x?.glossaryId);
    sheetTitle = "Entry";
    sheetBody = x && (
      <>
        <EntryDetail entry={x} glossary={g} />
        <div className="flex gap-2 px-4 pb-4">
          <Button
            variant="outline"
            onClick={() =>
              setSheet({
                kind: "entry-form",
                glossaryId: x.glossaryId,
                entryId: x.id,
              })
            }
          >
            Edit
          </Button>
          {screen.name !== "glossary" && g && (
            <Button
              variant="ghost"
              onClick={() => {
                setSheet(undefined);
                nav.push({ name: "glossary", id: g.id });
              }}
            >
              Open {g.name}
            </Button>
          )}
        </div>
      </>
    );
  } else if (sheet?.kind === "entry-form") {
    const x = data.entries.find((y) => y.id === sheet.entryId);
    sheetTitle = x ? "Edit entry" : "New entry";
    sheetBody = (
      <EntryForm
        key={sheet.entryId ?? "new"}
        store={store}
        glossaryId={sheet.glossaryId}
        entry={x}
        onDone={() => setSheet(undefined)}
        onOpenExisting={(id) => setSheet({ kind: "entry", id })}
      />
    );
  } else if (sheet?.kind === "glossary-form") {
    const g = data.glossaries.find((y) => y.id === sheet.id);
    sheetTitle = g ? "Glossary settings" : "New glossary";
    sheetBody = (
      <GlossaryForm
        store={store}
        glossary={g}
        onDone={() => setSheet(undefined)}
        onDeleted={() => {
          setSheet(undefined);
          goHome();
        }}
      />
    );
  }

  return (
    <div className="relative h-full overflow-y-auto">
      {page}
      {sheet && (
        <div className="fixed inset-0 z-30 flex flex-col justify-end bg-foreground/30">
          <button
            aria-label="Close"
            className="flex-1"
            onClick={() => setSheet(undefined)}
          />
          <div className="max-h-[85%] overflow-y-auto rounded-t-2xl bg-background">
            <div className="sticky top-0 flex items-center justify-between border-b bg-background px-4 py-2">
              <span className="font-semibold">{sheetTitle}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSheet(undefined)}
              >
                Close
              </Button>
            </div>
            {sheetBody}
          </div>
        </div>
      )}
    </div>
  );
}
