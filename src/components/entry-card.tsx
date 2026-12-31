"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import { EntryDetails, EntryPart } from "@/components/entry-details";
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
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { inLanguage } from "@/lib/languages";
import type { EntryMatches } from "@/lib/search";
import { openEditSheet } from "@/lib/sheet-url";
import { deleteEntry, type Entry, type Glossary } from "@/lib/storage";
import { offerUndo } from "@/lib/undo";

/**
 * Narrow, to leave the term room on a phone. On getting focus they scroll to
 * above the Undo bar at its tallest, rather than behind it. Larger text, which
 * leaves the card less than 16rem, has the bar's buttons below its text.
 */
const ACTION_CLASS =
  "scroll-mb-48 px-2.5 @max-[16rem]/card-header:scroll-mb-60";

/**
 * Everything about an entry, wherever entries are listed. Its term is as wide
 * as it needs, so a right-to-left one stays next to its translations.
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

  async function handleDelete() {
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
            <EntryPart name="Glossary" className="wrap-anywhere">
              {glossary.name}
            </EntryPart>
          </CardDescription>
        )}
        <CardAction className="-my-2.5 -mr-2 flex flex-wrap @max-[16rem]/card-header:mt-0 @max-[16rem]/card-header:-ml-2.5">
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
            // The next card takes this one's place at once, so a second tap
            // would delete that one too, and leave only that one to undo.
            onClick={ignoreSecondTap(handleDelete)}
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
        <EntryDetails entry={entry} glossary={glossary} matches={matches} />
        {entry.tags.length > 0 && (
          <EntryPart name="Tags" className="flex flex-wrap gap-1.5">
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
          </EntryPart>
        )}
      </CardContent>
    </Card>
  );
}
