"use client";

import Link from "next/link";
import { useLayoutEffect } from "react";

import { settingsUrl } from "@/lib/settings-url";

/** A section followed from another screen, to focus once Settings shows it. */
let awaitedId: string | undefined;

/**
 * Focuses the section itself, so that a screen reader reads on from its start
 * and Tab goes to the first control in it or after it. Scrolling is left to the
 * navigation.
 */
function focusSection(id: string) {
  document.getElementById(id)?.focus({ preventScroll: true });
}

/** Called by Settings, each time it is shown. */
export function useFocusFollowedSection() {
  useLayoutEffect(() => {
    if (awaitedId) focusSection(awaitedId);
    awaitedId = undefined;
  }, []);
}

/** Leads to one section of Settings, from there or from any other screen. */
export function SettingsSectionLink({
  sectionId,
  ...props
}: { sectionId: string } & Omit<
  React.ComponentProps<typeof Link>,
  "href" | "onNavigate"
>) {
  const url = settingsUrl(sectionId);

  return (
    <Link
      href={url}
      onNavigate={() => {
        // Next.js leaves focus on the link that was followed.
        if (location.pathname !== "/settings") {
          awaitedId = sectionId;
          return;
        }
        focusSection(sectionId);
        // For any other URL, Next.js scrolls once it has added the history
        // entry, which keeps where the person was for Back. It doesn't for the
        // URL they are already at, as when they follow the link, scroll away
        // and follow it again.
        if (location.pathname + location.hash === url) {
          document.getElementById(sectionId)?.scrollIntoView();
        }
      }}
      {...props}
    />
  );
}
