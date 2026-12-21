"use client";

// PROTOTYPE (throwaway): screen bodies every variant reuses. The variants
// differ in how you move between them, not in what a form or a card holds.

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  allTags,
  byName,
  LANGUAGES,
  search,
  shuffle,
  type Data,
  type Entry,
  type Glossary,
  type Hit,
} from "./data";

export type Store = {
  data: Data;
  saveEntry: (entry: Entry) => void;
  deleteEntry: (id: string) => void;
  saveGlossary: (glossary: Glossary) => void;
  deleteGlossary: (id: string) => void;
};

export type Nav<S> = {
  stack: S[];
  push: (s: S) => void;
  pop: () => void;
  reset: (s: S) => void;
};

export const field =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus:ring-2 focus:ring-ring/50";

export function Empty({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="text-lg font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

export function MissingGlossary({ onHome }: { onHome: () => void }) {
  return (
    <Empty
      title="This glossary isn't here"
      body="It was deleted, or it was made in another browser. dictio keeps glossaries only in the browser that created them, so links don't carry over to other devices."
      action={<Button onClick={onHome}>Go to your glossaries</Button>}
    />
  );
}

export function EntryDetail({
  entry,
  glossary,
}: {
  entry: Entry;
  glossary?: Glossary | undefined;
}) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <p className="text-2xl font-semibold">{entry.term}</p>
        {glossary && (
          <p className="text-xs text-muted-foreground">
            {glossary.from} → {glossary.to} · {glossary.name}
          </p>
        )}
      </div>
      <ol className="flex flex-col gap-1">
        {entry.translations.map((t, i) => (
          <li key={t} className={i === 0 ? "text-lg" : "text-muted-foreground"}>
            {t}
          </li>
        ))}
      </ol>
      {entry.examples.length > 0 && (
        <ul className="flex flex-col gap-1 border-l-2 pl-3 text-sm italic">
          {entry.examples.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {entry.note && <p className="text-sm">{entry.note}</p>}
      {entry.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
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
    </div>
  );
}

function ListField({
  label,
  values,
  onChange,
  multiline,
}: {
  label: string;
  values: string[];
  onChange: (v: string[]) => void;
  multiline?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      {values.map((v, i) => {
        const set = (next: string) =>
          onChange(values.map((x, j) => (j === i ? next : x)));
        return (
          <div key={i} className="flex gap-2">
            {multiline ? (
              <textarea
                className={field}
                rows={2}
                value={v}
                onChange={(ev) => set(ev.target.value)}
              />
            ) : (
              <input
                className={field}
                value={v}
                onChange={(ev) => set(ev.target.value)}
              />
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${label.toLowerCase()}`}
              onClick={() => onChange(values.filter((_, j) => j !== i))}
            >
              ×
            </Button>
          </div>
        );
      })}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => onChange([...values, ""])}
      >
        + Add {label.toLowerCase().replace(/s$/, "")}
      </Button>
    </fieldset>
  );
}

export function EntryForm({
  store,
  glossaryId,
  entry,
  onDone,
  onOpenExisting,
}: {
  store: Store;
  glossaryId: string;
  entry?: Entry | undefined;
  onDone: () => void;
  onOpenExisting: (id: string) => void;
}) {
  const [term, setTerm] = useState(entry?.term ?? "");
  const [translations, setTranslations] = useState(entry?.translations ?? [""]);
  const [examples, setExamples] = useState(entry?.examples ?? []);
  const [note, setNote] = useState(entry?.note ?? "");
  const [tags, setTags] = useState(entry?.tags.join(", ") ?? "");
  const [error, setError] = useState<{ text: string; existing?: string }>();

  const save = () => {
    const t = term.trim();
    const tr = translations.map((x) => x.trim()).filter(Boolean);
    if (!t || tr.length === 0) {
      setError({ text: "A term and at least one translation are required." });
      return;
    }
    const dup = store.data.entries.find(
      (x) =>
        x.glossaryId === glossaryId &&
        x.id !== entry?.id &&
        x.term.toLowerCase() === t.toLowerCase(),
    );
    if (dup) {
      setError({
        text: `"${dup.term}" is already in this glossary.`,
        existing: dup.id,
      });
      return;
    }
    store.saveEntry({
      id: entry?.id ?? crypto.randomUUID(),
      glossaryId,
      term: t,
      translations: tr,
      examples: examples.map((x) => x.trim()).filter(Boolean),
      note: note.trim(),
      tags: [
        ...new Set(
          tags
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ],
    });
    onDone();
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Term
        <input
          className={field}
          value={term}
          onChange={(ev) => setTerm(ev.target.value)}
        />
      </label>
      <ListField
        label="Translations"
        values={translations}
        onChange={setTranslations}
      />
      <ListField
        label="Example sentences"
        values={examples}
        onChange={setExamples}
        multiline
      />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Note
        <textarea
          className={field}
          rows={3}
          value={note}
          onChange={(ev) => setNote(ev.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Tags (comma separated)
        <input
          className={field}
          value={tags}
          onChange={(ev) => setTags(ev.target.value)}
        />
      </label>
      {error && (
        <p className="text-sm text-destructive">
          {error.text}{" "}
          {error.existing && (
            <button
              className="underline"
              onClick={() => error.existing && onOpenExisting(error.existing)}
            >
              Open it
            </button>
          )}
        </p>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" size="lg" onClick={save}>
          Save
        </Button>
        <Button variant="outline" size="lg" onClick={onDone}>
          Cancel
        </Button>
      </div>
      {entry && (
        <Button
          variant="destructive"
          onClick={() => {
            store.deleteEntry(entry.id);
            onDone();
          }}
        >
          Delete entry
        </Button>
      )}
    </div>
  );
}

export function GlossaryForm({
  store,
  glossary,
  onDone,
  onDeleted,
}: {
  store: Store;
  glossary?: Glossary | undefined;
  onDone: (id: string) => void;
  onDeleted?: () => void;
}) {
  const [name, setName] = useState(glossary?.name ?? "");
  const [from, setFrom] = useState(glossary?.from ?? "Spanish");
  const [to, setTo] = useState(glossary?.to ?? "English");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const count = glossary
    ? store.data.entries.filter((x) => x.glossaryId === glossary.id).length
    : 0;

  const save = () => {
    const n = name.trim();
    if (!n) return setError("A name is required.");
    if (from === to) return setError("The two languages must differ.");
    if (
      store.data.glossaries.some(
        (x) =>
          x.id !== glossary?.id && x.name.toLowerCase() === n.toLowerCase(),
      )
    )
      return setError("You already have a glossary with that name.");
    const id = glossary?.id ?? crypto.randomUUID();
    store.saveGlossary({ id, name: n, from, to });
    onDone(id);
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Name
        <input
          className={field}
          value={name}
          onChange={(ev) => setName(ev.target.value)}
        />
      </label>
      {(["Learning", "Translated into"] as const).map((label, i) => (
        <label key={label} className="flex flex-col gap-1 text-sm font-medium">
          {label}
          <select
            className={field}
            disabled={!!glossary}
            value={i === 0 ? from : to}
            onChange={(ev) =>
              i === 0 ? setFrom(ev.target.value) : setTo(ev.target.value)
            }
          >
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      ))}
      {glossary && (
        <p className="text-xs text-muted-foreground">
          Languages are fixed once a glossary is created.
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button size="lg" onClick={save}>
        {glossary ? "Save" : "Create glossary"}
      </Button>
      {glossary &&
        (confirming ? (
          <div className="flex flex-col gap-2 rounded-md border border-destructive/40 p-3">
            <p className="text-sm">
              Delete “{glossary.name}” and its {count} entries? This can&apos;t
              be undone.
            </p>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={() => {
                  store.deleteGlossary(glossary.id);
                  onDeleted?.();
                }}
              >
                Delete
              </Button>
              <Button variant="outline" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="destructive" onClick={() => setConfirming(true)}>
            Delete glossary
          </Button>
        ))}
    </div>
  );
}

export function Training({
  store,
  glossary,
  only,
  onExit,
  onOpenEntry,
  renderMissed,
}: {
  store: Store;
  glossary: Glossary;
  only?: string[];
  onExit: () => void;
  onOpenEntry: (id: string) => void;
  renderMissed?: ((entry: Entry) => React.ReactNode) | undefined;
}) {
  const pool = store.data.entries.filter(
    (x) => x.glossaryId === glossary.id && (!only || only.includes(x.id)),
  );
  const [order, setOrder] = useState(() => shuffle(pool));
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [knew, setKnew] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [ended, setEnded] = useState(false);
  const card = order[i];

  if (pool.length === 0)
    return (
      <Empty
        title="Nothing to train yet"
        body="Add a few entries to this glossary first."
        action={<Button onClick={onExit}>Back</Button>}
      />
    );

  if (ended || !card) {
    const answered = knew.length + missed.length;
    const missedEntries = store.data.entries.filter((x) =>
      missed.includes(x.id),
    );
    return (
      <div className="flex flex-col gap-4 p-4">
        <p className="text-2xl font-semibold">
          You knew {knew.length} of {answered}
        </p>
        {missedEntries.length > 0 && (
          <>
            <p className="text-sm font-medium">Missed</p>
            {renderMissed ? (
              <div className="flex flex-col gap-2">
                {missedEntries.map((x) => (
                  <div key={x.id}>{renderMissed(x)}</div>
                ))}
              </div>
            ) : (
              <ul className="flex flex-col divide-y rounded-md border">
                {missedEntries.map((x) => (
                  <li key={x.id}>
                    <button
                      className="w-full p-3 text-left"
                      onClick={() => onOpenEntry(x.id)}
                    >
                      {x.term}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              size="lg"
              onClick={() => {
                setOrder(shuffle(missedEntries));
                setI(0);
                setKnew([]);
                setMissed([]);
                setEnded(false);
                setRevealed(false);
              }}
            >
              Train the {missedEntries.length} missed
            </Button>
          </>
        )}
        <Button variant="outline" size="lg" onClick={onExit}>
          Done
        </Button>
      </div>
    );
  }

  const grade = (ok: boolean) => {
    (ok ? setKnew : setMissed)((xs) => [...xs, card.id]);
    setRevealed(false);
    setI(i + 1);
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          {i + 1} / {order.length}
        </span>
        <button className="underline" onClick={() => setEnded(true)}>
          End session
        </button>
      </div>
      <button
        className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-xl border p-6 text-center"
        onClick={() => setRevealed(true)}
      >
        <span className="text-3xl font-semibold">{card.term}</span>
        {revealed ? (
          <>
            {card.translations.map((t) => (
              <span key={t} className="text-lg">
                {t}
              </span>
            ))}
            {card.examples.map((x) => (
              <span key={x} className="text-sm text-muted-foreground italic">
                {x}
              </span>
            ))}
            {card.note && <span className="text-sm">{card.note}</span>}
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Tap to reveal</span>
        )}
      </button>
      {revealed ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => grade(false)}>
            I didn&apos;t
          </Button>
          <Button size="lg" onClick={() => grade(true)}>
            I knew it
          </Button>
        </div>
      ) : (
        <Button size="lg" onClick={() => setRevealed(true)}>
          Show translations
        </Button>
      )}
    </div>
  );
}

export function SearchPanel({
  store,
  onOpen,
  initialGlossaryId,
  renderHit,
}: {
  store: Store;
  onOpen: (hit: Hit) => void;
  renderHit?: ((hit: Hit) => React.ReactNode) | undefined;
  initialGlossaryId?: string | undefined;
}) {
  const [query, setQuery] = useState("");
  const [glossaryId, setGlossaryId] = useState(initialGlossaryId ?? "");
  const [tag, setTag] = useState("");
  const hits = search(store.data, query, {
    glossaryId: glossaryId || undefined,
    tag: tag || undefined,
  });
  const nameOf = (id: string) =>
    store.data.glossaries.find((x) => x.id === id)?.name ?? "";
  const idle = !query.trim() && !glossaryId && !tag;

  return (
    <div className="flex flex-col gap-3 p-4">
      <input
        className={field}
        type="search"
        placeholder="Search every glossary"
        value={query}
        onChange={(ev) => setQuery(ev.target.value)}
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          className={field}
          value={glossaryId}
          onChange={(ev) => setGlossaryId(ev.target.value)}
        >
          <option value="">All glossaries</option>
          {byName(store.data.glossaries).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <select
          className={field}
          value={tag}
          onChange={(ev) => setTag(ev.target.value)}
        >
          <option value="">Any tag</option>
          {allTags(store.data).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {idle ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Type to search terms, translations, tags, notes and examples.
        </p>
      ) : hits.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No entries found
        </p>
      ) : renderHit ? (
        <div className="flex flex-col gap-2">
          {hits.map((hit) => (
            <div key={hit.entry.id}>{renderHit(hit)}</div>
          ))}
        </div>
      ) : (
        <ul className="flex flex-col divide-y">
          {hits.map((hit) => (
            <li key={hit.entry.id}>
              <button
                className="flex w-full flex-col items-start gap-0.5 py-3 text-left"
                onClick={() => onOpen(hit)}
              >
                <span className="font-medium">{hit.entry.term}</span>
                <span className="text-sm text-muted-foreground">
                  {hit.entry.translations.join(", ")}
                </span>
                {hit.field !== "term" && hit.field !== "translation" && (
                  <span className="rounded bg-muted px-1 text-xs">
                    {hit.field}: {hit.match}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  {nameOf(hit.entry.glossaryId)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DataPanel() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-sm text-muted-foreground">
        Your data lives only in this browser. Export it to keep a copy.
      </p>
      <Button size="lg">Export all data</Button>
      <Button variant="outline" size="lg">
        Import (replaces everything)
      </Button>
    </div>
  );
}
