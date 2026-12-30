"use client";

import { use } from "react";
import { browser } from "react-dom";

import { Button } from "@/components/ui/button";
import { daysAgoText } from "@/lib/calendar-date";
import { useLastExport } from "@/lib/storage";
import { FieldError } from "@/components/ui/field";
import { useExport } from "@/lib/use-export";
import { useToday } from "@/lib/use-today";

import { YourDataSkeleton } from "./your-data-skeleton";

export function YourData() {
  use(browser("The last export is stored in this browser's IndexedDB."));

  const { handleExport, exportFailure } = useExport();

  const lastExport = useLastExport();
  const currentDate = useToday();
  if (lastExport === undefined) return <YourDataSkeleton />;

  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status">
        Last export:{" "}
        {lastExport === null ? "never" : daysAgoText(lastExport, currentDate)}
      </p>
      <Button onClick={handleExport}>Export</Button>
      {exportFailure && <FieldError>{exportFailure}</FieldError>}
    </div>
  );
}
