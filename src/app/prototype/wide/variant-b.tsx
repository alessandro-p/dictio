"use client";

// PROTOTYPE (throwaway). Variant B: a sidebar app.
// - A permanent sidebar holds the logo, search, every glossary and Settings,
//   so home is only an overview: you rarely need it.
// - Glossary: a header with Train and a "New entry" button (no floating +),
//   entries as cards in as many columns as fit.
// - Sheets become a panel that slides over from the right, keeping the list
//   in view beside it.
// - Settings is a page in the main area, with its sections in a sub-nav.

import { useState } from "react";
import { Ellipsis, FolderPlus, Plus, Search, Settings, X } from "lucide-react";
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

export const name = "Sidebar";

export function VariantB({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [sheet, setSheet] = useState<Sheet>();
  const [lastId, setLastId] = useState<string>();
  const [section, setSection] = useState("ai");
  const undo = useUndo(store);
  const sorted = byName(data.glossaries);
  const goHome = () => nav.reset({ name: "glossaries" });
  const open = (id: string) => {
    setLastId(id);
    nav.reset({ name: "glossary", id });
  };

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

  const current = screen.name === "glossary" ? screen.id : undefined;
  const grid = "columns-[20rem] gap-3 [&>*]:mb-3";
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
          <header className="sticky top-0 z-10 flex items-center gap-3 border-b bg-background/90 px-6 py-4 backdrop-blur">
            <div className="flex-1">
              <h1 className="truncate text-2xl font-semibold">{g.name}</h1>
              <p className="text-sm text-muted-foreground">
                {g.from} → {g.to} · {entries.length}{" "}
                {entries.length === 1 ? "entry" : "entries"}
              </p>
            </div>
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
            <Button
              variant="outline"
              disabled={entries.length === 0}
              onClick={() => nav.push({ name: "train", glossaryId: g.id })}
            >
              Train
            </Button>
            <Button
              onClick={() => setSheet({ kind: "entry-form", glossaryId: g.id })}
            >
              <Plus /> New entry
            </Button>
          </header>
          {entries.length === 0 ? (
            <Empty
              title="No entries yet"
              body={`Add a ${g.from} term and its ${g.to} translations with New entry.`}
            />
          ) : (
            <div className={`p-6 ${grid}`}>{entries.map((x) => card(x))}</div>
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
        <div className="mx-auto max-w-5xl px-2 pt-4">
          <SearchPanel
            store={store}
            initialGlossaryId={from?.name === "glossary" ? from.id : undefined}
            onOpen={() => undefined}
            renderHit={(hit) => card(hit.entry, nameOf(hit.entry.glossaryId))}
          />
        </div>
      );
      break;
    }
    case "data": {
      const s = SETTINGS.find((x) => x.key === section) ?? SETTINGS[0];
      page = (
        <div className="flex gap-8 p-6">
          <nav className="flex w-48 shrink-0 flex-col gap-1">
            <h1 className="mb-3 text-2xl font-semibold">Settings</h1>
            {SETTINGS.map((x) => (
              <button
                key={x.key}
                className={`rounded-lg px-3 py-2 text-left ${x.key === section ? "bg-secondary font-semibold text-secondary-foreground" : "hover:bg-muted"}`}
                onClick={() => setSection(x.key)}
              >
                {x.title}
              </button>
            ))}
          </nav>
          <section className="max-w-xl flex-1 rounded-xl border bg-card">
            <h2 className="border-b px-4 py-3 text-lg font-semibold">
              {s?.title}
            </h2>
            {s?.body}
          </section>
        </div>
      );
      break;
    }
    case "missing":
      page = <MissingGlossary onHome={goHome} />;
      break;
    default:
      page =
        sorted.length === 0 ? (
          <Empty
            title="Welcome to dictio"
            body="Collect the terms you're learning, with their translations, and train on them. Start with New glossary in the sidebar."
          />
        ) : (
          <div className="p-6">
            <h1 className="mb-4 text-2xl font-semibold">Your glossaries</h1>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
              {sorted.map((g) => {
                const n = entriesOf(data, g.id).length;
                return (
                  <button
                    key={g.id}
                    className="flex flex-col items-start gap-1 rounded-xl border p-5 text-left"
                    style={tint(g.id)}
                    onClick={() => open(g.id)}
                  >
                    <span className="text-xl font-semibold">{g.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {g.from} → {g.to} · {n} {n === 1 ? "entry" : "entries"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
  }

  const content =
    sheet &&
    sheetContent(sheet, {
      store,
      lastId,
      setLastId,
      setSheet,
      onCreated: open,
      onDeleted: goHome,
    });

  return (
    <div className="flex h-full">
      <aside className="flex w-64 shrink-0 flex-col gap-3 border-r bg-muted/50 p-3">
        <button className="px-2 py-2 text-left" onClick={goHome}>
          <Wordmark />
        </button>
        <button
          className={`flex items-center gap-2 rounded-full border bg-background px-3 py-2 text-left text-sm text-muted-foreground ${screen.name === "search" ? "ring-2 ring-ring" : ""}`}
          onClick={() => nav.reset({ name: "search" })}
        >
          <Search className="size-4" /> Search
        </button>
        <p className="px-2 pt-2 text-xs font-semibold text-muted-foreground uppercase">
          Glossaries
        </p>
        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {sorted.map((g) => (
            <button
              key={g.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-2 text-left ${g.id === current ? "bg-background font-semibold shadow-sm" : "hover:bg-background/60"}`}
              onClick={() => open(g.id)}
            >
              <span
                className="size-3 shrink-0 rounded-full border"
                style={tint(g.id)}
              />
              <span className="flex-1 truncate">{g.name}</span>
              <span className="text-xs text-muted-foreground">
                {entriesOf(data, g.id).length}
              </span>
            </button>
          ))}
          <button
            className="flex items-center gap-2 rounded-lg px-2 py-2 text-left text-muted-foreground hover:bg-background/60"
            onClick={() => setSheet({ kind: "glossary-form" })}
          >
            <FolderPlus className="size-4" /> New glossary
          </button>
        </nav>
        <button
          className={`mb-12 flex items-center gap-2 rounded-lg px-2 py-2 text-left ${screen.name === "data" ? "bg-background font-semibold" : "hover:bg-background/60"}`}
          onClick={() => nav.reset({ name: "data" })}
        >
          <Settings className="size-4" /> Settings
        </button>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-y-auto">{page}</main>

      {undo.deleted && (
        <UndoToast
          deleted={undo.deleted}
          onUndo={undo.undo}
          className="bottom-6 left-72"
        />
      )}

      {content && (
        <Overlay
          kind="panel"
          title={content.title}
          onClose={() => setSheet(undefined)}
        >
          {content.body}
        </Overlay>
      )}
    </div>
  );
}
