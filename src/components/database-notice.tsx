"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDatabaseState } from "@/lib/storage";

const MESSAGES = {
  "out-of-date": "dictio was updated in another tab. Reload to keep going.",
  unavailable: "dictio can't store data in this browser.",
};

/** Blocks the screen while dictio can't use its database. */
export function DatabaseNotice() {
  const state = useDatabaseState();
  if (state === undefined || state === "ready") return null;

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{MESSAGES[state]}</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => window.location.reload()}>
            Reload
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
