"use client";

// PROTOTYPE (throwaway): pieces the wide variants share. The variants differ
// in layout and in where forms and Settings open, not in what they hold.

import { useEffect, useState } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { byName, type Entry } from "../screens/data";
import { DataPanel, EntryForm, field, GlossaryForm } from "../screens/shared";
import type { Store } from "../screens/shared";
import { DIRECTIONS } from "../identity/directions";
import { LOGOS } from "../identity/logos";

const playful = DIRECTIONS.find((d) => d.key === "C");
const bubbles = LOGOS.find((l) => l.key === "1");

export const tint = (id: string) => playful?.brand.glossaryStyle?.(id) ?? {};

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2 text-2xl font-semibold">
      {bubbles && <bubbles.Mark size={size} />}
      dictio
    </span>
  );
}

export function EntryCard({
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
    <article className="relative break-inside-avoid rounded-xl border bg-card p-4 pr-20">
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

// "dialog": centred modal. "panel": slides over from the right edge.
export function Overlay({
  kind,
  title,
  onClose,
  children,
}: {
  kind: "dialog" | "panel";
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const box =
    kind === "dialog"
      ? "m-auto max-h-[85vh] w-full max-w-lg rounded-2xl"
      : "ml-auto h-full w-[28rem] border-l";
  return (
    <div className="fixed inset-0 z-40 flex bg-foreground/30 p-0">
      <button
        aria-label="Close"
        className="absolute inset-0"
        onClick={onClose}
      />
      <div
        className={`relative flex flex-col overflow-y-auto bg-background shadow-xl ${box}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-2">
          <span className="font-semibold">{title}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function UndoToast({
  deleted,
  onUndo,
  className,
}: {
  deleted: Entry;
  onUndo: () => void;
  className: string;
}) {
  return (
    <div
      className={`fixed z-30 flex w-80 items-center justify-between rounded-lg bg-foreground px-4 py-2 text-sm text-background shadow-lg ${className}`}
    >
      <span className="truncate">Deleted “{deleted.term}”</span>
      <button className="font-semibold underline" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}

export function useUndo(store: Store) {
  const [deleted, setDeleted] = useState<Entry>();
  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => setDeleted(undefined), 5000);
    return () => clearTimeout(t);
  }, [deleted]);
  return {
    deleted,
    remove: (entry: Entry) => {
      store.deleteEntry(entry.id);
      setDeleted(entry);
    },
    undo: () => {
      if (deleted) store.saveEntry(deleted);
      setDeleted(undefined);
    },
  };
}

export type Sheet =
  | { kind: "entry-form"; glossaryId?: string; entryId?: string }
  | { kind: "glossary-form"; id?: string };

// The body of a form, whatever container a variant puts it in.
export function sheetContent(
  sheet: Sheet,
  {
    store,
    lastId,
    setLastId,
    setSheet,
    onCreated,
    onDeleted,
  }: {
    store: Store;
    lastId: string | undefined;
    setLastId: (id: string) => void;
    setSheet: (s: Sheet | undefined) => void;
    onCreated: (id: string) => void;
    onDeleted: () => void;
  },
): { title: string; body: React.ReactNode } {
  const { data } = store;
  const sorted = byName(data.glossaries);
  if (sheet.kind === "glossary-form") {
    const g = data.glossaries.find((y) => y.id === sheet.id);
    return {
      title: g ? "Glossary settings" : "New glossary",
      body: (
        <GlossaryForm
          store={store}
          glossary={g}
          onDone={(id) => {
            setSheet(undefined);
            if (!g) {
              setLastId(id);
              onCreated(id);
            }
          }}
          onDeleted={() => {
            setSheet(undefined);
            onDeleted();
          }}
        />
      ),
    };
  }
  const x = data.entries.find((y) => y.id === sheet.entryId);
  const glossaryId = sheet.glossaryId ?? lastId ?? sorted[0]?.id ?? "";
  return {
    title: x ? "Edit entry" : "New entry",
    body: (
      <>
        {!x && !sheet.glossaryId && (
          <label className="flex flex-col gap-1 px-4 pt-4 text-sm font-medium">
            Glossary
            <select
              className={field}
              value={glossaryId}
              onChange={(ev) => setLastId(ev.target.value)}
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
          key={`${sheet.entryId ?? "new"}-${glossaryId}`}
          store={store}
          glossaryId={glossaryId}
          entry={x}
          onDone={() => setSheet(undefined)}
          onOpenExisting={(id) =>
            setSheet({ kind: "entry-form", glossaryId, entryId: id })
          }
        />
      </>
    ),
  };
}

function AiSection() {
  const [on, setOn] = useState(false);
  return (
    <div className="flex flex-col gap-3 p-4">
      <label className="flex items-center justify-between gap-4">
        <span>
          <span className="block font-medium">AI suggestions</span>
          <span className="text-sm text-muted-foreground">
            Suggests translations and example sentences while you write an
            entry. Turning it on downloads a 1 GB model to this device; turning
            it off deletes it.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="size-6 accent-primary"
          checked={on}
          onChange={(ev) => setOn(ev.target.checked)}
        />
      </label>
      {on && (
        <div className="flex flex-col gap-1 text-sm">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-2/5 bg-primary" />
          </div>
          Downloading… 412 MB of 1.0 GB
        </div>
      )}
    </div>
  );
}

function AboutSection() {
  return (
    <div className="flex flex-col gap-3 p-4 text-sm">
      <p>
        dictio keeps everything in this browser, on this device. Nothing is sent
        anywhere, and there is no account or sync.
      </p>
      <p>
        Clearing site data wipes your glossaries. Safari deletes a site&apos;s
        data after 7 days without a visit unless dictio is installed to the Home
        Screen.
      </p>
      <p className="font-medium">
        Install dictio to keep your data, and export it now and then as a
        backup.
      </p>
    </div>
  );
}

export const SETTINGS: { key: string; title: string; body: React.ReactNode }[] =
  [
    { key: "ai", title: "AI suggestions", body: <AiSection /> },
    { key: "data", title: "Your data", body: <DataPanel /> },
    { key: "about", title: "About your data", body: <AboutSection /> },
  ];
