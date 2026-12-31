"use client";

import { usePathname } from "next/navigation";

import { SettingsSectionLink } from "@/components/settings-section-link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ABOUT_YOUR_DATA_ID } from "@/lib/settings-url";

/** On every screen but training, which has nothing to distract from it. */
export function PlaygroundBanner() {
  if (usePathname() === "/train") return null;

  return (
    // Tall enough for all of the link's 44px where the text is a single line:
    // the top bar covers what reaches below the banner.
    <Alert className="rounded-none border-x-0 border-t-0 py-3">
      <AlertDescription>
        Experimental playground: your data stays in this browser and can be
        lost.{" "}
        <SettingsSectionLink
          sectionId={ABOUT_YOUR_DATA_ID}
          // Its ::after makes it taller to tap without moving the lines. An
          // outline would go around that too, through the line above.
          className="relative inline-block rounded-xs font-medium text-foreground outline-hidden after:absolute after:inset-x-0 after:-inset-y-3.5 focus-visible:ring-2 focus-visible:ring-ring"
        >
          About your data
        </SettingsSectionLink>
      </AlertDescription>
    </Alert>
  );
}
