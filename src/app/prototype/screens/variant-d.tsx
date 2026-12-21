"use client";

// PROTOTYPE (throwaway). Variant D: C's hub and sheets, combined.
// - One centred floating + : in a glossary it adds an entry; on the hub it
//   offers "New entry" (glossary picked, defaulting to the last one used) or
//   "New glossary".
// - Entries are full cards in the list (nothing to open), each with Edit and
//   Delete; Delete takes effect at once and offers Undo instead of asking.
// - Search is in view on the hub (B) and one tap away in every glossary,
//   prefiltered to it; results are the same cards, labelled with the glossary.
// - Training is full screen with nothing else in view (A); missed entries come
//   back as cards. Entries never get a URL of their own.

import { useContext, useEffect, useState } from "react";
import {
  ChevronLeft,
  Download,
  Ellipsis,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandContext } from "../identity/brand";
import { byName, entriesOf, type Entry, type Screen } from "./data";
import {
  DataPanel,
  Empty,
  EntryForm,
  field,
  GlossaryForm,
  MissingGlossary,
  SearchPanel,
  Training,
  type Nav,
  type Store,
} from "./shared";

export const name = "Combined";

type Sheet =
  | { kind: "entry-form"; glossaryId?: string; entryId?: string }
  | { kind: "glossary-form"; id?: string };

function EntryCard({
  entry,
  label,
  onEdit,
  onDelete,
}: {
  entry: Entry;
  label?: string | undefined;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [primary, ...rest] = entry.translations;
  return (
    <article className="relative rounded-xl border bg-card p-4 pr-20">
      <div className="absolute top-2 right-2 flex">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Edit ${entry.term}`}
          onClick={onEdit}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${entry.term}`}
          onClick={onDelete}
        >
          <Trash2 />
        </Button>
      </div>
      {label && <p className="mb-1 text-xs text-muted-foreground">{label}</p>}
      <h3 className="text-lg font-semibold">{entry.term}</h3>
      <p>
        {primary}
        {rest.length > 0 && (
          <span className="text-muted-foreground"> · {rest.join(" · ")}</span>
        )}
      </p>
      {entry.examples.map((x) => (
        <p key={x} className="mt-2 text-sm text-muted-foreground italic">
          {x}
        </p>
      ))}
      {entry.note && <p className="mt-2 text-sm">{entry.note}</p>}
      {entry.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {entry.tags.map((t) => (
            <span
              key={t}
              className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function Top({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-12 items-center gap-1 border-b bg-background px-1">
      <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
        <ChevronLeft />
      </Button>
      <h1 className="flex-1 truncate font-semibold">{title}</h1>
      {children}
    </header>
  );
}

export function VariantD({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [sheet, setSheet] = useState<Sheet>();
  const [menu, setMenu] = useState(false);
  const [deleted, setDeleted] = useState<Entry>();
  const [lastId, setLastId] = useState<string>();
  const brand = useContext(BrandContext);
  const sorted = byName(data.glossaries);
  const goHome = () => nav.reset({ name: "glossaries" });

  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => setDeleted(undefined), 5000);
    return () => clearTimeout(t);
  }, [deleted]);

  const card = (entry: Entry, label?: string) => (
    <EntryCard
      entry={entry}
      label={label}
      onEdit={() =>
        setSheet({
          kind: "entry-form",
          glossaryId: entry.glossaryId,
          entryId: entry.id,
        })
      }
      onDelete={() => {
        store.deleteEntry(entry.id);
        setDeleted(entry);
      }}
    />
  );

  let page: React.ReactNode;
  let fab: (() => void) | undefined;

  switch (screen.name) {
    case "glossary": {
      const g = data.glossaries.find((x) => x.id === screen.id);
      if (!g) {
        page = <MissingGlossary onHome={goHome} />;
        break;
      }
      const entries = entriesOf(data, g.id);
      fab = () => {
        setLastId(g.id);
        setSheet({ kind: "entry-form", glossaryId: g.id });
      };
      page = (
        <>
          <Top title={g.name} onBack={goHome}>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search"
              onClick={() => nav.push({ name: "search" })}
            >
              <Search />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Glossary settings"
              onClick={() => setSheet({ kind: "glossary-form", id: g.id })}
            >
              <Ellipsis />
            </Button>
          </Top>
          <div className="flex items-center justify-between gap-3 px-4 pt-3">
            <span className="text-sm text-muted-foreground">
              {g.from} → {g.to} · {entries.length}{" "}
              {entries.length === 1 ? "entry" : "entries"}
            </span>
            <Button
              disabled={entries.length === 0}
              onClick={() => nav.push({ name: "train", glossaryId: g.id })}
            >
              Train
            </Button>
          </div>
          {entries.length === 0 ? (
            <Empty
              title="No entries yet"
              body={`Tap + to add a ${g.from} term and its ${g.to} translations.`}
            />
          ) : (
            <div className="flex flex-col gap-2 p-3 pb-24">
              {entries.map((x) => (
                <div key={x.id}>{card(x)}</div>
              ))}
            </div>
          )}
        </>
      );
      break;
    }
    case "train": {
      const g = data.glossaries.find((x) => x.id === screen.glossaryId);
      page = g ? (
        <div className="flex min-h-full flex-col">
          <header className="flex h-12 items-center justify-between border-b px-4">
            <span className="font-semibold">{g.name}</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Leave training"
              onClick={nav.pop}
            >
              <X />
            </Button>
          </header>
          <Training
            store={store}
            glossary={g}
            onExit={nav.pop}
            onOpenEntry={() => undefined}
            renderMissed={(x) => card(x)}
          />
        </div>
      ) : (
        <MissingGlossary onHome={goHome} />
      );
      break;
    }
    case "search": {
      const from = nav.stack.at(-2);
      const scoped = from?.name === "glossary" ? from.id : undefined;
      const nameOf = (id: string) =>
        data.glossaries.find((x) => x.id === id)?.name;
      page = (
        <>
          <Top title="Search" onBack={nav.pop} />
          <SearchPanel
            store={store}
            initialGlossaryId={scoped}
            onOpen={() => undefined}
            renderHit={(hit) => card(hit.entry, nameOf(hit.entry.glossaryId))}
          />
        </>
      );
      break;
    }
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
      fab =
        sorted.length === 0
          ? () => setSheet({ kind: "glossary-form" })
          : () => setMenu(!menu);
      page = (
        <div className="flex flex-col gap-3 p-4 pb-24">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">
              {brand.wordmark ?? "dictio"}
            </h1>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Export and import"
              onClick={() => nav.push({ name: "data" })}
            >
              <Download />
            </Button>
          </div>
          {sorted.length > 0 && (
            <button
              className="flex w-full items-center gap-2 rounded-full border bg-muted px-4 py-2.5 text-left text-muted-foreground"
              onClick={() => nav.push({ name: "search" })}
            >
              <Search className="size-4" /> Search every glossary
            </button>
          )}
          {sorted.length === 0 ? (
            <Empty
              title="Welcome to dictio"
              body="Collect the terms you're learning, with their translations, and train on them. Start with a glossary: tap +."
            />
          ) : (
            sorted.map((g) => {
              const n = entriesOf(data, g.id).length;
              return (
                <section
                  key={g.id}
                  className="flex items-center gap-2 rounded-xl border pr-3"
                  style={brand.glossaryStyle?.(g.id)}
                >
                  <button
                    className="flex flex-1 flex-col items-start p-4 text-left"
                    onClick={() => {
                      setLastId(g.id);
                      nav.push({ name: "glossary", id: g.id });
                    }}
                  >
                    <span className="text-lg font-semibold">{g.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {g.from} → {g.to} · {n} {n === 1 ? "entry" : "entries"}
                    </span>
                  </button>
                  <Button
                    variant="outline"
                    disabled={n === 0}
                    onClick={() =>
                      nav.push({ name: "train", glossaryId: g.id })
                    }
                  >
                    Train
                  </Button>
                </section>
              );
            })
          )}
        </div>
      );
  }

  let sheetBody: React.ReactNode;
  let sheetTitle = "";
  if (sheet?.kind === "entry-form") {
    const x = data.entries.find((y) => y.id === sheet.entryId);
    const glossaryId = sheet.glossaryId ?? lastId ?? sorted[0]?.id ?? "";
    sheetTitle = x ? "Edit entry" : "New entry";
    sheetBody = (
      <>
        {!x && !sheet.glossaryId && (
          <label className="flex flex-col gap-1 px-4 pt-4 text-sm font-medium">
            Glossary
            <select
              className={field}
              value={glossaryId}
              onChange={(ev) => {
                setLastId(ev.target.value);
              }}
            >
              {sorted.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.from} → {g.to})
                </option>
              ))}
            </select>
          </label>
        )}
        <EntryForm
          key={sheet.entryId ?? "new"}
          store={store}
          glossaryId={glossaryId}
          entry={x}
          onDone={() => setSheet(undefined)}
          onOpenExisting={(id) =>
            setSheet({ kind: "entry-form", glossaryId, entryId: id })
          }
        />
      </>
    );
  } else if (sheet?.kind === "glossary-form") {
    const g = data.glossaries.find((y) => y.id === sheet.id);
    sheetTitle = g ? "Glossary settings" : "New glossary";
    sheetBody = (
      <GlossaryForm
        store={store}
        glossary={g}
        onDone={(id) => {
          setSheet(undefined);
          if (!g) {
            setLastId(id);
            nav.push({ name: "glossary", id });
          }
        }}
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

      {menu && fab && (
        <div
          className="fixed inset-0 z-20 flex flex-col items-center justify-end gap-2 bg-foreground/20 pb-24"
          onClick={() => setMenu(false)}
        >
          <Button
            size="lg"
            variant="secondary"
            className="shadow-md"
            onClick={() => {
              setMenu(false);
              setSheet({ kind: "entry-form" });
            }}
          >
            <SquarePen /> New entry
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="shadow-md"
            onClick={() => {
              setMenu(false);
              setSheet({ kind: "glossary-form" });
            }}
          >
            <FolderPlus /> New glossary
          </Button>
        </div>
      )}

      {fab && !sheet && (
        <Button
          aria-label={menu ? "Close" : "Add"}
          className="fixed bottom-6 left-1/2 z-30 size-14 -translate-x-1/2 rounded-full shadow-lg"
          onClick={fab}
        >
          {menu ? <X className="size-6" /> : <Plus className="size-6" />}
        </Button>
      )}

      {deleted && (
        <div className="fixed inset-x-3 bottom-24 z-30 flex items-center justify-between rounded-lg bg-foreground px-4 py-2 text-sm text-background shadow-lg">
          <span className="truncate">Deleted “{deleted.term}”</span>
          <button
            className="font-semibold underline"
            onClick={() => {
              store.saveEntry(deleted);
              setDeleted(undefined);
            }}
          >
            Undo
          </button>
        </div>
      )}

      {sheet && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-foreground/30">
          <button
            aria-label="Close"
            className="flex-1"
            onClick={() => setSheet(undefined)}
          />
          <div className="max-h-[90%] overflow-y-auto rounded-t-2xl bg-background">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-2">
              <span className="font-semibold">{sheetTitle}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close"
                onClick={() => setSheet(undefined)}
              >
                <X />
              </Button>
            </div>
            {sheetBody}
          </div>
        </div>
      )}
    </div>
  );
}
