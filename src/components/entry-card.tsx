"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { inLanguage } from "@/lib/languages";
import type { EntryMatches } from "@/lib/search";
import { openEditSheet } from "@/lib/sheet-url";
import { deleteEntry, type Entry, type Glossary } from "@/lib/storage";
import { offerUndo } from "@/lib/undo";

/**
 * Narrow, to leave the term room on a phone. On getting focus they scroll to
 * above the Undo bar at its tallest, rather than behind it.
 */
const ACTION_CLASS = "scroll-mb-48 px-2.5";

/**
 * Everything about an entry, wherever entries are listed. Each text is as wide
 * as it needs, so a right-to-left term stays next to its translations.
 */
export function EntryCard({
  entry,
  glossary,
  showsGlossary = false,
  matches,
  editRef,
}: {
  entry: Entry;
  /** The entry's own glossary, for its languages. */
  glossary: Glossary;
  /** Names the glossary, where entries of others are listed too. */
  showsGlossary?: boolean;
  /** What a search matched, to highlight. */
  matches?: EntryMatches | undefined;
  /** The Edit button, which gets focus back once the edit form closes. */
  editRef?: React.Ref<HTMLButtonElement>;
}) {
  const [deleteFailed, setDeleteFailed] = useState(false);

  async function handleDelete(event: React.MouseEvent) {
    // The next card takes this one's place at once, so the second click of a
    // double click would delete that one too, and leave only that one to undo.
    if (event.detail > 1) return;
    // Taken away first, so that a second failure is announced too.
    setDeleteFailed(false);
    const result = await deleteEntry(entry.id);
    if (result.ok) {
      // Another tab may have got there first. This copy is still good to undo.
      offerUndo(result.entry ?? entry, glossary.firstLanguage);
    } else {
      setDeleteFailed(true);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2
            {...inLanguage(glossary.firstLanguage)}
            className="w-fit text-lg wrap-anywhere"
          >
            {entry.term}
          </h2>
        </CardTitle>
        {showsGlossary && (
          <CardDescription>
            <Part name="Glossary" className="wrap-anywhere">
              {glossary.name}
            </Part>
          </CardDescription>
        )}
        <CardAction className="-my-2.5 -mr-2 flex">
          <Button
            ref={editRef}
            variant="ghost"
            className={ACTION_CLASS}
            aria-label={`Edit ${entry.term}`}
            onClick={() => openEditSheet(entry.id)}
          >
            <PencilIcon />
            Edit
          </Button>
          <Button
            variant="ghost"
            className={ACTION_CLASS}
            aria-label={`Delete ${entry.term}`}
            onClick={handleDelete}
          >
            <Trash2Icon />
            Delete
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {deleteFailed && (
          <FieldError>
            Couldn&apos;t delete. Nothing has changed. Try again.
          </FieldError>
        )}
        <Part name="Translations" className="flex flex-col gap-1">
          {entry.translations.map((translation, index) => (
            <p
              key={index}
              {...inLanguage(glossary.destinationLanguage)}
              className="w-fit text-base wrap-anywhere text-muted-foreground first:font-semibold first:text-card-foreground"
            >
              {translation}
            </p>
          ))}
        </Part>
        {entry.exampleSentences.length > 0 && (
          <Part name="Example sentences" className="flex flex-col gap-1">
            {entry.exampleSentences.map((sentence, index) => (
              <p
                key={index}
                {...inLanguage(glossary.firstLanguage)}
                className="w-fit wrap-anywhere whitespace-pre-line italic"
              >
                <Highlight isOn={matches?.exampleSentences[index]}>
                  {sentence}
                </Highlight>
              </p>
            ))}
          </Part>
        )}
        {entry.note && (
          <Part name="Note">
            <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">
              <Highlight isOn={matches?.note}>{entry.note}</Highlight>
            </p>
          </Part>
        )}
        {entry.tags.length > 0 && (
          <Part name="Tags" className="flex flex-wrap gap-1.5">
            {entry.tags.map((tag, index) => (
              <Badge
                key={tag}
                {...(matches?.tags[index]
                  ? { variant: "default", render: <mark /> }
                  : { variant: "secondary" })}
                className="h-auto max-w-full wrap-anywhere whitespace-normal"
              >
                {tag}
              </Badge>
            ))}
          </Part>
        )}
      </CardContent>
    </Card>
  );
}

/** Has a text stand out as what a search matched. */
function Highlight({
  isOn = false,
  children,
}: {
  isOn?: boolean | undefined;
  children: string;
}) {
  if (!isOn) return children;
  return (
    <mark className="rounded-sm bg-accent box-decoration-clone px-1 py-0.5 text-accent-foreground">
      {children}
    </mark>
  );
}

/** Looks tell the parts of an entry apart, and this name does on a screen reader. */
function Part({
  name,
  ...props
}: { name: string } & React.ComponentProps<"div">) {
  return <div role="group" aria-label={name} {...props} />;
}
