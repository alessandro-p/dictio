"use client";

// PROTOTYPE (throwaway). Variant C: list and detail.
// - A top bar (logo, search, New entry, gear) over the full width.
// - Home: big glossary tiles in a grid, with a tile to make a new one.
// - Glossary: two panes. A compact list of terms on the left; on the right a
//   docked pane showing the chosen entry as a full card, or the entry form
//   when adding or editing. The form never covers the list.
// - Everything else that was a sheet (glossary settings, New entry from home)
//   becomes a centred dialog. Settings is a dialog with tabs.

import { useState } from "react";
import { ChevronLeft, Ellipsis, Plus, Search, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { byName, entriesOf, type Entry, type Screen } from "../screens/data";
import {
  Empty,
  EntryForm,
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

export const name = "List and detail";

type Pane = { mode: "view"; id: string } | { mode: "edit"; id?: string };

export function VariantC({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const { data } = store;
  const [sheet, setSheet] = useState<Sheet>();
  const [settings, setSettings] = useState<string>();
  const [pane, setPane] = useState<Pane>();
  const [lastId, setLastId] = useState<string>();
  const undo = useUndo(store);
  const sorted = byName(data.glossaries);
  const goHome = () => nav.reset({ name: "glossaries" });
  const open = (id: string) => {
    setLastId(id);
    setPane(undefined);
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

  let page: React.ReactNode;

  switch (screen.name) {
    case "glossary": {
      const g = data.glossaries.find((x) => x.id === screen.id);
      if (!g) {
        page = <MissingGlossary onHome={goHome} />;
        break;
      }
      const entries = entriesOf(data, g.id);
      const chosen =
        pane?.mode === "view"
          ? entries.find((x) => x.id === pane.id)
          : undefined;
      const editing =
        pane?.mode === "edit"
          ? data.entries.find((x) => x.id === pane.id)
          : undefined;

      let right: React.ReactNode;
      if (pane?.mode === "edit") {
        right = (
          <div className="rounded-xl border bg-card">
            <p className="border-b px-4 py-3 font-semibold">
              {editing ? "Edit entry" : "New entry"}
            </p>
            <EntryForm
              key={pane.id ?? "new"}
              store={store}
              glossaryId={g.id}
              entry={editing}
              onDone={() =>
                setPane(pane.id ? { mode: "view", id: pane.id } : undefined)
              }
              onOpenExisting={(id) => setPane({ mode: "edit", id })}
            />
          </div>
        );
      } else if (chosen) {
        right = (
          <EntryCard
            entry={chosen}
            onEdit={() => setPane({ mode: "edit", id: chosen.id })}
            onDelete={() => {
              undo.remove(chosen);
              setPane(undefined);
            }}
          />
        );
      } else {
        right = (
          <Empty
            title={entries.length ? "Pick an entry" : "No entries yet"}
            body={
              entries.length
                ? "Choose a term on the left to see it in full, or add a new one."
                : `Add a ${g.from} term and its ${g.to} translations.`
            }
            action={
              <Button onClick={() => setPane({ mode: "edit" })}>
                <Plus /> New entry
              </Button>
            }
          />
        );
      }

      page = (
        <div className="flex h-full">
          <section className="flex w-96 shrink-0 flex-col border-r">
            <div className="flex items-center gap-1 border-b p-3">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Back"
                onClick={goHome}
              >
                <ChevronLeft />
              </Button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-semibold">{g.name}</h1>
                <p className="text-xs text-muted-foreground">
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
            </div>
            <div className="flex gap-2 p-3">
              <Button
                className="flex-1"
                onClick={() => setPane({ mode: "edit" })}
              >
                <Plus /> New entry
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={entries.length === 0}
                onClick={() => nav.push({ name: "train", glossaryId: g.id })}
              >
                Train
              </Button>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
              {entries.map((x) => {
                const on =
                  (pane?.mode === "view" || pane?.mode === "edit") &&
                  pane.id === x.id;
                return (
                  <li key={x.id}>
                    <button
                      className={`flex w-full flex-col rounded-lg px-3 py-2 text-left ${on ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"}`}
                      onClick={() => setPane({ mode: "view", id: x.id })}
                    >
                      <span className="font-semibold">{x.term}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {x.translations.join(" · ")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="min-w-0 flex-1 overflow-y-auto bg-muted/30 p-6">
            <div className="mx-auto max-w-xl">{right}</div>
          </section>
        </div>
      );
      break;
    }
    case "search": {
      const from = nav.stack.at(-2);
      const nameOf = (id: string) =>
        data.glossaries.find((x) => x.id === id)?.name;
      page = (
        <div className="mx-auto h-full max-w-5xl overflow-y-auto px-2 pt-4">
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
    case "missing":
      page = <MissingGlossary onHome={goHome} />;
      break;
    default:
      page = (
        <div className="mx-auto h-full max-w-6xl overflow-y-auto p-8">
          {sorted.length === 0 && (
            <Empty
              title="Welcome to dictio"
              body="Collect the terms you're learning, with their translations, and train on them. Start with a glossary."
            />
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
            {sorted.map((g) => {
              const n = entriesOf(data, g.id).length;
              return (
                <section
                  key={g.id}
                  className="flex aspect-[4/3] flex-col justify-between rounded-2xl border p-5"
                  style={tint(g.id)}
                >
                  <button
                    className="flex flex-col items-start text-left"
                    onClick={() => open(g.id)}
                  >
                    <span className="text-2xl font-semibold">{g.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {g.from} → {g.to}
                    </span>
                  </button>
                  <div className="flex items-end justify-between">
                    <span className="text-4xl font-semibold">{n}</span>
                    <Button
                      variant="outline"
                      disabled={n === 0}
                      onClick={() =>
                        nav.push({ name: "train", glossaryId: g.id })
                      }
                    >
                      Train
                    </Button>
                  </div>
                </section>
              );
            })}
            <button
              className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-muted-foreground hover:bg-muted"
              onClick={() => setSheet({ kind: "glossary-form" })}
            >
              <Plus className="size-8" /> New glossary
            </button>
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
  const tab = SETTINGS.find((x) => x.key === settings);

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center gap-4 border-b px-6">
        <button onClick={goHome} aria-label="Home">
          <Wordmark />
        </button>
        <button
          className="mx-auto flex w-full max-w-lg items-center gap-2 rounded-full border bg-muted px-4 py-2 text-left text-muted-foreground"
          onClick={() => nav.reset({ name: "search" })}
        >
          <Search className="size-4" /> Search every glossary
        </button>
        {screen.name !== "glossary" && sorted.length > 0 && (
          <Button onClick={() => setSheet({ kind: "entry-form" })}>
            <Plus /> New entry
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Settings"
          onClick={() => setSettings("ai")}
        >
          <Settings />
        </Button>
      </header>

      <main className="min-h-0 flex-1">{page}</main>

      {undo.deleted && (
        <UndoToast
          deleted={undo.deleted}
          onUndo={undo.undo}
          className="bottom-6 left-6"
        />
      )}

      {content && (
        <Overlay
          kind="dialog"
          title={content.title}
          onClose={() => setSheet(undefined)}
        >
          {content.body}
        </Overlay>
      )}

      {tab && (
        <Overlay
          kind="dialog"
          title="Settings"
          onClose={() => setSettings(undefined)}
        >
          <div className="flex gap-1 border-b px-3 pt-2">
            {SETTINGS.map((x) => (
              <button
                key={x.key}
                className={`-mb-px border-b-2 px-3 py-2 text-sm ${x.key === tab.key ? "border-primary font-semibold" : "border-transparent text-muted-foreground"}`}
                onClick={() => setSettings(x.key)}
              >
                {x.title}
              </button>
            ))}
          </div>
          {tab.body}
        </Overlay>
      )}
    </div>
  );
}
