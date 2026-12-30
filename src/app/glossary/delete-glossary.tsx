"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";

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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { deleteGlossary, type Glossary } from "@/lib/storage";

/** A transition that lasts from confirming until home is on screen. */
export type Deletion = {
  isDeleting: boolean;
  startDeleting: React.TransitionStartFunction;
};

type Props = { glossary: Glossary } & Deletion;

export function DeleteGlossary(props: Props) {
  return (
    <AlertDialog
      onOpenChange={(_open, details) => {
        // Closing it now would look like cancelling, which it can't do any more.
        if (props.isDeleting) details.cancel();
      }}
    >
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        Delete glossary
      </AlertDialogTrigger>
      <AlertDialogContent>
        <Confirmation {...props} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Confirmation({ glossary, isDeleting, startDeleting }: Props) {
  const router = useRouter();
  const [deleteFailed, setDeleteFailed] = useState(false);

  function handleDelete() {
    if (isDeleting) return;
    startDeleting(async () => {
      const result = await deleteGlossary(glossary.id);
      // React takes what follows an await out of the transition.
      startTransition(() => {
        setDeleteFailed(!result.ok);
        // The person may have gone elsewhere meanwhile.
        if (result.ok && isGlossaryOnScreen(glossary.id)) router.replace("/");
      });
    });
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle className="wrap-anywhere">
          Delete “{glossary.name}”?
        </AlertDialogTitle>
        <AlertDialogDescription>
          {glossary.entryCount === 0
            ? "It has no entries."
            : `Its ${entryCountText(glossary.entryCount)} will be deleted with it.`}{" "}
          You can&apos;t undo this.
        </AlertDialogDescription>
      </AlertDialogHeader>
      {deleteFailed && (
        <FieldError>
          Couldn&apos;t delete. Nothing has changed. Try again.
        </FieldError>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={handleDelete}>
          Delete
        </AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

function isGlossaryOnScreen(id: string) {
  const { pathname, search } = window.location;
  return (
    pathname === "/glossary" && new URLSearchParams(search).get("id") === id
  );
}
