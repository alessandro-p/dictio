"use client";

import { cn } from "cn";
import { useLayoutEffect, useRef, useState } from "react";

import { entryCountText } from "@/components/glossary-summary";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import {
  parseFile,
  replaceAll,
  type FileFailure,
  type FileGlossary,
  type Glossary,
} from "@/lib/storage";
import { withdrawEveryUndo } from "@/lib/undo";
import { useSinglePress } from "@/lib/use-single-press";

const REFUSALS: Record<FileFailure | "unreadable", string> = {
  unreadable: "Couldn't read this file. Nothing has changed.",
  "not-dictio":
    "This isn't a dictio file, or it's damaged. Nothing has changed.",
  newer:
    "This file is from a newer dictio. Reload dictio to update it, then import the file again. Nothing has changed.",
  invalid:
    "This file has something dictio can't keep, such as a term that is there twice or a text that is too long. Nothing has changed.",
};

/** A file that can replace everything, once the person confirms it. */
type ValidFile = { name: string; glossaries: FileGlossary[] };

/** Where the last file chosen has got to. */
type Import =
  | { step: "refused"; reason: keyof typeof REFUSALS }
  | { step: "confirming"; file: ValidFile }
  | { step: "done"; file: ValidFile };

/** Replaces everything with a file from the person's device. */
export function ImportFile({
  glossaries,
}: {
  /** Those stored now, which the import replaces. */
  glossaries: Glossary[];
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const isShown = useRef(false);
  const choiceCount = useRef(0);
  const [current, setCurrent] = useState<Import>();
  // Focus returns to Import on closing, so a held Enter would press it too.
  useSinglePress();

  // Next.js keeps the screen after the person leaves it. Coming back mustn't
  // find a question or a message from last time.
  useLayoutEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
      setCurrent(undefined);
    };
  }, []);

  async function handleChoose(event: React.ChangeEvent<HTMLInputElement>) {
    const [file] = event.target.files ?? [];
    // Choosing the same file again is no change unless it's taken out.
    event.target.value = "";
    if (!file) return;
    const choice = ++choiceCount.current;
    // Taken away first, so that a second refusal is announced too.
    setCurrent(undefined);
    const next = await readFile(file);
    // A slow file mustn't answer for one that was chosen after it.
    if (isShown.current && choice === choiceCount.current) setCurrent(next);
  }

  function handleImported(file: ValidFile) {
    withdrawEveryUndo();
    if (isShown.current) setCurrent({ step: "done", file });
  }

  return (
    <>
      <Button
        ref={buttonRef}
        variant="outline"
        onClick={() => pickerRef.current?.click()}
      >
        Import
      </Button>
      <input
        ref={pickerRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={handleChoose}
      />
      {/* Always here, as screen readers only announce changes to a live region
          they already know. */}
      <p
        role="status"
        // Out of the way while empty, so that it leaves no gap.
        className={cn(current?.step !== "done" && "sr-only")}
      >
        {current?.step === "done" &&
          `Imported ${contentsText(countFile(current.file))}.`}
      </p>
      {current?.step === "refused" && (
        <FieldError>{REFUSALS[current.reason]}</FieldError>
      )}
      {current?.step === "confirming" && (
        <Confirmation
          file={current.file}
          glossaries={glossaries}
          opener={buttonRef}
          onCancel={() => setCurrent(undefined)}
          onImported={() => handleImported(current.file)}
        />
      )}
    </>
  );
}

async function readFile(file: File): Promise<Import> {
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    // Moved or changed since it was chosen, say.
    return { step: "refused", reason: "unreadable" };
  }
  let text: string;
  try {
    // Not file.text(), which puts "\uFFFD" for what isn't UTF-8, so that a term
    // would be stored damaged.
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { step: "refused", reason: "not-dictio" };
  }
  const parsed = parseFile(text);
  return parsed.ok
    ? {
        step: "confirming",
        file: { name: file.name, glossaries: parsed.glossaries },
      }
    : { step: "refused", reason: parsed.error };
}

function Confirmation({
  file,
  glossaries,
  opener,
  onCancel,
  onImported,
}: {
  file: ValidFile;
  glossaries: Glossary[];
  /** Where focus goes on closing. */
  opener: React.RefObject<HTMLElement | null>;
  onCancel: () => void;
  onImported: () => void;
}) {
  const [isReplacing, setIsReplacing] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function handleReplace() {
    if (isReplacing) return;
    setIsReplacing(true);
    // Taken away first, so that a second failure is announced too.
    setHasFailed(false);
    const result = await replaceAll(file.glossaries);
    if (result.ok) {
      onImported();
      return;
    }
    setIsReplacing(false);
    setHasFailed(true);
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        // Closing it now would look like cancelling, which it can't do any more.
        if (!open && !isReplacing) onCancel();
      }}
    >
      <AlertDialogContent finalFocus={opener}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Replace everything with this file?
          </AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {glossaries.length === 0
              ? "You have no glossaries to lose."
              : `You will lose the ${contentsText(countStored(glossaries))} you have now. You can't undo this.`}
            <span className="mt-1.5 block">
              “{file.name}” has {contentsText(countFile(file))}.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {hasFailed && (
          <FieldError>
            Couldn&apos;t import. Nothing has changed. Try again.
          </FieldError>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isReplacing}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={ignoreSecondTap(handleReplace)}
          >
            Replace everything
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** How many glossaries there are, and entries in all of them. */
type Contents = { glossaryCount: number; entryCount: number };

function countStored(glossaries: Glossary[]): Contents {
  return {
    glossaryCount: glossaries.length,
    entryCount: sum(glossaries.map(({ entryCount }) => entryCount)),
  };
}

function countFile({ glossaries }: ValidFile): Contents {
  return {
    glossaryCount: glossaries.length,
    entryCount: sum(glossaries.map(({ entries }) => entries.length)),
  };
}

function sum(counts: number[]) {
  return counts.reduce((total, count) => total + count, 0);
}

function contentsText({ glossaryCount, entryCount }: Contents) {
  if (glossaryCount === 0) return "no glossaries";
  const glossaries = glossaryCount === 1 ? "glossary" : "glossaries";
  return `${glossaryCount} ${glossaries} and ${entryCountText(entryCount)}`;
}
