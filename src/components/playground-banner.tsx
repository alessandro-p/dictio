"use client";

import { usePathname } from "next/navigation";

import { SettingsSectionLink } from "@/components/settings-section-link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ABOUT_YOUR_DATA_ID } from "@/lib/settings-url";

/** On every screen but training, which has nothing to distract from it. */
export function PlaygroundBanner() {
  if (usePathname() === "/train") return null;

  return (
    <Alert className="rounded-none border-x-0 border-t-0">
      <AlertDescription>
        Experimental playground: your data stays in this browser and can be
        lost.{" "}
        <SettingsSectionLink
          sectionId={ABOUT_YOUR_DATA_ID}
          className="font-medium text-foreground"
        >
          About your data
        </SettingsSectionLink>
      </AlertDescription>
    </Alert>
  );
}
