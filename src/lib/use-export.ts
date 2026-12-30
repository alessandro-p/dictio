import "client-only";

import { useState } from "react";

import { today } from "@/lib/calendar-date";
import { downloadJson } from "@/lib/download";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { buildExport, recordExport } from "@/lib/storage";

const FAILURES = {
  "not-exported":
    "Couldn't export your data. Nothing was downloaded. Try again.",
  "not-recorded": "Your data was exported, but dictio couldn't save the date.",
};

/** What an Export button does, and what to say if it fails. */
export function useExport() {
  const [failure, setFailure] = useState<keyof typeof FAILURES>();
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    ignoreSecondTap();
    // A key pressed again while it exports would otherwise download two files.
    if (isExporting) return;
    setIsExporting(true);
    // Taken away first, so that a second failure is announced too.
    setFailure(undefined);
    setFailure(await exportData());
    setIsExporting(false);
  }

  return {
    handleExport,
    /** Why the last export failed, for the person to read. */
    exportFailure: failure && FAILURES[failure],
  };
}

async function exportData(): Promise<keyof typeof FAILURES | undefined> {
  const built = await buildExport();
  if (!built.ok) return "not-exported";
  const date = today();
  downloadJson(`dictio-${date}.json`, built.text);
  // Only now, as a full disk must not keep a person from their backup.
  const recorded = await recordExport(date);
  return recorded.ok ? undefined : "not-recorded";
}
