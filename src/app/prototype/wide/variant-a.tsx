"use client";

// PROTOTYPE (throwaway). Variant A: the phone layout, widened.
// - A full-width top bar (logo, search, gear) over one centred column.
// - Home: glossary cards in two columns. Glossary: entry cards in two columns.
// - The centred floating + stays. Sheets become centred dialogs.
// - Settings is a page: its sections stacked in the column.

import { useState } from "react";
import {
  ChevronLeft,
  Ellipsis,
  FolderPlus,
  Plus,
  Search,
  Settings,
  SquarePen,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { byName, entriesOf, type Entry, type Screen } from "../screens/data";
import {
  Empty,
  MissingGlossary,
  SearchPanel,
  Training,
  type Nav,
  type Store,
} from "../screens/shared";
import {
  EntryCard,
  Overlay,
  SETTINGS,
  sheetContent,
  tint,
  UndoToast,
  useUndo,
  Wordmark,
  type Sheet,
} from "./parts";

export const name = "Centred column";

export function VariantA({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [sheet, setSheet] = useState<Sheet>();
  const [menu, setMenu] = useState(false);
  const [lastId, setLastId] = useState<string>();
  const undo = useUndo(store);
  const sorted = byName(data.glossaries);
  const goHome = () => nav.reset({ name: "glossaries" });

  const card = (entry: Entry, label?: string) => (
    <EntryCard
      key={entry.id}
      entry={entry}
      label={label}
      onEdit={() =>
        setSheet({
          kind: "entry-form",
          glossaryId: entry.glossaryId,
          entryId: entry.id,
        })
      }
      onDelete={() => undo.remove(entry)}
    />
  );

  if (screen.name === "train") {
    const g = data.glossaries.find((x) => x.id === screen.glossaryId);
    return (
      <div className="flex h-full flex-col overflow-y-auto">
        <header className="flex h-14 items-center justify-between border-b px-6">
          <span className="font-semibold">{g?.name}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Leave training"
            onClick={nav.pop}
          >
            <X />
          </Button>
        </header>
        <div className="mx-auto w-full max-w-xl flex-1">
          {g ? (
            <Training
              store={store}
              glossary={g}
              onExit={nav.pop}
              onOpenEntry={() => undefined}
              renderMissed={(x) => card(x)}
            />
          ) : (
            <MissingGlossary onHome={goHome} />
          )}
        </div>
      </div>
    );
  }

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
          <div className="flex items-center gap-2 pt-6">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Back"
              onClick={goHome}
            >
              <ChevronLeft />
            </Button>
            <h1 className="flex-1 truncate text-3xl font-semibold">{g.name}</h1>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search this glossary"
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
          </div>
          <div className="flex items-center justify-between gap-3 py-3 pl-12">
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
              body={`Click + to add a ${g.from} term and its ${g.to} translations.`}
            />
          ) : (
            <div className="columns-2 gap-3 pb-28 [&>*]:mb-3">
              {entries.map((x) => card(x))}
            </div>
          )}
        </>
      );
      break;
    }
    case "search": {
      const from = nav.stack.at(-2);
      const nameOf = (id: string) =>
        data.glossaries.find((x) => x.id === id)?.name;
      page = (
        <>
          <h1 className="pt-6 text-3xl font-semibold">Search</h1>
          <SearchPanel
            store={store}
            initialGlossaryId={from?.name === "glossary" ? from.id : undefined}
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
          <h1 className="pt-6 pb-2 text-3xl font-semibold">Settings</h1>
          <div className="flex flex-col gap-4 pb-12">
            {SETTINGS.map((s) => (
              <section key={s.key} className="rounded-xl border bg-card">
                <h2 className="border-b px-4 py-3 text-lg font-semibold">
                  {s.title}
                </h2>
                {s.body}
              </section>
            ))}
          </div>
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
      page =
        sorted.length === 0 ? (
          <Empty
            title="Welcome to dictio"
            body="Collect the terms you're learning, with their translations, and train on them. Start with a glossary: click +."
          />
        ) : (
          <>
            <h1 className="pt-6 pb-3 text-3xl font-semibold">
              Your glossaries
            </h1>
            <div className="grid grid-cols-2 gap-3 pb-28">
              {sorted.map((g) => {
                const n = entriesOf(data, g.id).length;
                return (
                  <section
                    key={g.id}
                    className="flex items-center gap-2 rounded-xl border pr-3"
                    style={tint(g.id)}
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
              })}
            </div>
          </>
        );
  }

  const content =
    sheet &&
    sheetContent(sheet, {
      store,
      lastId,
      setLastId,
      setSheet,
      onCreated: (id) => nav.push({ name: "glossary", id }),
      onDeleted: goHome,
    });

  return (
    <div className="relative h-full overflow-y-auto">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-4 px-6">
          <button onClick={goHome} aria-label="Home">
            <Wordmark />
          </button>
          <button
            className="mx-auto flex w-full max-w-md items-center gap-2 rounded-full border bg-muted px-4 py-2 text-left text-muted-foreground"
            onClick={() => nav.push({ name: "search" })}
          >
            <Search className="size-4" /> Search every glossary
          </button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => nav.push({ name: "data" })}
          >
            <Settings />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6">{page}</main>

      {menu && fab && (
        <div
          className="fixed inset-0 z-20 flex flex-col items-center justify-end gap-2 bg-foreground/20 pb-40"
          onClick={() => setMenu(false)}
        >
          <Button
            size="lg"
            variant="secondary"
            className="shadow-md"
            onClick={() => setSheet({ kind: "entry-form" })}
          >
            <SquarePen /> New entry
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="shadow-md"
            onClick={() => setSheet({ kind: "glossary-form" })}
          >
            <FolderPlus /> New glossary
          </Button>
        </div>
      )}

      {fab && !sheet && (
        <Button
          aria-label={menu ? "Close" : "Add"}
          className="fixed bottom-20 left-1/2 z-30 size-14 -translate-x-1/2 rounded-full shadow-lg"
          onClick={fab}
        >
          {menu ? <X className="size-6" /> : <Plus className="size-6" />}
        </Button>
      )}

      {undo.deleted && (
        <UndoToast
          deleted={undo.deleted}
          onUndo={undo.undo}
          className="bottom-40 left-1/2 -translate-x-1/2"
        />
      )}

      {content && (
        <Overlay
          kind="dialog"
          title={content.title}
          onClose={() => {
            setSheet(undefined);
            setMenu(false);
          }}
        >
          {content.body}
        </Overlay>
      )}
    </div>
  );
}
