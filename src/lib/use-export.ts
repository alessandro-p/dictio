import "client-only";

import { useState } from "react";

import { today } from "@/lib/calendar-date";
import { downloadJson } from "@/lib/download";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { buildExport, recordExport, type LastExport } from "@/lib/storage";

const FAILURES = {
  "not-exported":
    "Couldn't export your data. Nothing was downloaded. Try again.",
  "not-recorded": "Your data was exported, but dictio couldn't save the date.",
};

/** What an Export button does, and what to say if it fails. */
export function useExport(lastExport: LastExport | null | undefined) {
  const [failure, setFailure] = useState<{
    reason: keyof typeof FAILURES;
    /** When the last export was that had succeeded by then. */
    lastExportAt: number | undefined;
  }>();
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    ignoreSecondTap();
    // A key pressed again while it exports would otherwise download two files.
    if (isExporting) return;
    setIsExporting(true);
    // Taken away first, so that a second failure is announced too.
    setFailure(undefined);
    const reason = await exportData();
    if (reason) setFailure({ reason, lastExportAt: lastExport?.at });
    setIsExporting(false);
  }

  return {
    handleExport,
    /**
     * Why the last export here failed, for the person to read. Gone once a later
     * one succeeds, wherever it was made.
     */
    exportFailure:
      failure && failure.lastExportAt === lastExport?.at
        ? FAILURES[failure.reason]
        : undefined,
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
