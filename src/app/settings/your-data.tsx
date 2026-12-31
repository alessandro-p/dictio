"use client";

import { use } from "react";
import { browser } from "react-dom";

import { Button } from "@/components/ui/button";
import { daysAgoText } from "@/lib/calendar-date";
import { ignoreSecondTap } from "@/lib/ignore-second-tap";
import { useGlossaries, useLastExport } from "@/lib/storage";
import { FieldError } from "@/components/ui/field";
import { useExport } from "@/lib/use-export";
import { useToday } from "@/lib/use-today";

import { ImportFile } from "./import-file";
import { YourDataSkeleton } from "./your-data-skeleton";

export function YourData() {
  use(browser("The last export is stored in this browser's IndexedDB."));

  const glossaries = useGlossaries();
  const lastExport = useLastExport();
  const { handleExport, exportFailure } = useExport(lastExport);
  const currentDate = useToday();
  if (!glossaries || lastExport === undefined) return <YourDataSkeleton />;

  return (
    <div className="flex flex-col items-start gap-4">
      <p role="status">
        Last export:{" "}
        {lastExport === null
          ? "never"
          : daysAgoText(lastExport.date, currentDate)}
      </p>
      <Button onClick={ignoreSecondTap(handleExport)}>Export</Button>
      {exportFailure && <FieldError>{exportFailure}</FieldError>}
      <ImportFile glossaries={glossaries} />
    </div>
  );
}
