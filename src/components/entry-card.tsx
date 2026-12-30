import { PencilIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { inLanguage } from "@/lib/languages";
import { openEditSheet } from "@/lib/sheet-url";
import type { Entry, Glossary } from "@/lib/storage";

/**
 * Everything about an entry, wherever entries are listed. Each text is as wide
 * as it needs, so a right-to-left term stays next to its translations.
 */
export function EntryCard({
  entry,
  glossary,
  editRef,
}: {
  entry: Entry;
  /** The entry's own glossary, for its languages. */
  glossary: Glossary;
  /** The Edit button, which gets focus back once the edit form closes. */
  editRef?: React.Ref<HTMLButtonElement>;
}) {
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
        <CardAction>
          <Button
            ref={editRef}
            variant="ghost"
            aria-label={`Edit ${entry.term}`}
            className="-mt-2.5 -mr-2"
            onClick={() => openEditSheet(entry.id)}
          >
            <PencilIcon />
            Edit
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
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
                {sentence}
              </p>
            ))}
          </Part>
        )}
        {entry.note && (
          <Part name="Note">
            <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">
              {entry.note}
            </p>
          </Part>
        )}
        {entry.tags.length > 0 && (
          <Part name="Tags" className="flex flex-wrap gap-1.5">
            {entry.tags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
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

/** Looks tell the parts of an entry apart, and this name does on a screen reader. */
function Part({
  name,
  ...props
}: { name: string } & React.ComponentProps<"div">) {
  return <div role="group" aria-label={name} {...props} />;
}
