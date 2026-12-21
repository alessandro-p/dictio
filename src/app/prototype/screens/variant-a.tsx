"use client";

// PROTOTYPE (throwaway). Variant A: bottom tabs (Glossaries / Search / Data),
// every screen a full page with a back arrow, entries open read-only first.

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

export const name = "Bottom tabs";

function Header({
  title,
  onBack,
  action,
}: {
  title: string;
  onBack?: (() => void) | undefined;
  action?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b bg-background px-2">
      {onBack ? (
        <Button variant="ghost" size="icon" aria-label="Back" onClick={onBack}>
          ←
        </Button>
      ) : (
        <span className="w-2" />
      )}
      <h1 className="flex-1 truncate font-semibold">{title}</h1>
      {action}
    </header>
  );
}

export function VariantA({ store, nav }: { store: Store; nav: Nav<Screen> }) {
  const screen = nav.stack.at(-1) ?? { name: "glossaries" };
  const back = nav.stack.length > 1 ? nav.pop : undefined;
  const { data } = store;
  const tab =
    screen.name === "search"
      ? "search"
      : screen.name === "data"
        ? "data"
        : "glossaries";
  const inTraining = screen.name === "train";

  let body: React.ReactNode;
  switch (screen.name) {
    case "glossaries":
      body = (
        <>
          <Header
            title="Glossaries"
            action={
              <Button
                size="sm"
                onClick={() => nav.push({ name: "glossary-form" })}
              >
                + New
              </Button>
            }
          />
          {data.glossaries.length === 0 ? (
            <Empty
              title="No glossaries yet"
              body="A glossary holds the terms you're learning in one language, with their translations."
              action={
                <Button onClick={() => nav.push({ name: "glossary-form" })}>
                  Create your first glossary
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {byName(data.glossaries).map((g) => (
                <li key={g.id}>
                  <button
                    className="flex w-full items-center justify-between p-4 text-left"
                    onClick={() => nav.push({ name: "glossary", id: g.id })}
                  >
                    <span>
                      <span className="block font-medium">{g.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {g.from} → {g.to}
                      </span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {entriesOf(data, g.id).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      );
      break;
    case "glossary": {
      const g = data.glossaries.find((x) => x.id === screen.id);
      if (!g) {
        body = (
          <>
            <Header title="Not found" onBack={back} />
            <MissingGlossary onHome={() => nav.reset({ name: "glossaries" })} />
          </>
        );
        break;
      }
      const entries = entriesOf(data, g.id);
      body = (
        <>
          <Header
            title={g.name}
            onBack={back}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => nav.push({ name: "glossary-form", id: g.id })}
              >
                Edit
              </Button>
            }
          />
          <div className="flex gap-2 p-4">
            <Button
              className="flex-1"
              size="lg"
              disabled={entries.length === 0}
              onClick={() => nav.push({ name: "train", glossaryId: g.id })}
            >
              Train
            </Button>
            <Button
              className="flex-1"
              size="lg"
              variant="outline"
              onClick={() => nav.push({ name: "entry-form", glossaryId: g.id })}
            >
              + Add entry
            </Button>
          </div>
          {entries.length === 0 ? (
            <Empty
              title="No entries yet"
              body={`Add a ${g.from} term and its ${g.to} translations.`}
            />
          ) : (
            <ul className="divide-y border-t">
              {entries.map((x) => (
                <li key={x.id}>
                  <button
                    className="flex w-full flex-col p-4 text-left"
                    onClick={() => nav.push({ name: "entry", id: x.id })}
                  >
                    <span className="font-medium">{x.term}</span>
                    <span className="text-sm text-muted-foreground">
                      {x.translations.join(", ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      );
      break;
    }
    case "entry": {
      const x = data.entries.find((y) => y.id === screen.id);
      const g = data.glossaries.find((y) => y.id === x?.glossaryId);
      body = x ? (
        <>
          <Header
            title={x.term}
            onBack={back}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  nav.push({
                    name: "entry-form",
                    glossaryId: x.glossaryId,
                    entryId: x.id,
                  })
                }
              >
                Edit
              </Button>
            }
          />
          <EntryDetail entry={x} glossary={g} />
        </>
      ) : (
        <>
          <Header title="Not found" onBack={back} />
          <Empty
            title="This entry isn't here"
            body="It may have been deleted."
          />
        </>
      );
      break;
    }
    case "entry-form": {
      const x = data.entries.find((y) => y.id === screen.entryId);
      body = (
        <>
          <Header title={x ? "Edit entry" : "New entry"} onBack={back} />
          <EntryForm
            store={store}
            glossaryId={screen.glossaryId}
            entry={x}
            onDone={nav.pop}
            onOpenExisting={(id) => nav.push({ name: "entry", id })}
          />
        </>
      );
      break;
    }
    case "glossary-form": {
      const g = data.glossaries.find((y) => y.id === screen.id);
      body = (
        <>
          <Header title={g ? "Edit glossary" : "New glossary"} onBack={back} />
          <GlossaryForm
            store={store}
            glossary={g}
            onDone={(id) =>
              g ? nav.pop() : nav.reset({ name: "glossary", id })
            }
            onDeleted={() => nav.reset({ name: "glossaries" })}
          />
        </>
      );
      break;
    }
    case "train": {
      const g = data.glossaries.find((y) => y.id === screen.glossaryId);
      body = g ? (
        <>
          <Header title={`Training · ${g.name}`} onBack={back} />
          <Training
            store={store}
            glossary={g}
            onExit={nav.pop}
            onOpenEntry={(id) => nav.push({ name: "entry", id })}
          />
        </>
      ) : (
        <MissingGlossary onHome={() => nav.reset({ name: "glossaries" })} />
      );
      break;
    }
    case "search":
      body = (
        <>
          <Header title="Search" />
          <SearchPanel
            store={store}
            onOpen={(hit) => nav.push({ name: "entry", id: hit.entry.id })}
          />
        </>
      );
      break;
    case "data":
      body = (
        <>
          <Header title="Your data" />
          <DataPanel />
        </>
      );
      break;
    case "missing":
      body = (
        <>
          <Header title="Not found" />
          <MissingGlossary onHome={() => nav.reset({ name: "glossaries" })} />
        </>
      );
      break;
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto">{body}</div>
      {!inTraining && (
        <nav className="grid grid-cols-3 border-t bg-background">
          {(
            [
              ["glossaries", "Glossaries"],
              ["search", "Search"],
              ["data", "Data"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className={`py-3 text-sm ${tab === key ? "font-semibold text-foreground" : "text-muted-foreground"}`}
              onClick={() => nav.reset({ name: key })}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
