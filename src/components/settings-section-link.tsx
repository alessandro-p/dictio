"use client";

import Link from "next/link";

import { settingsUrl } from "@/lib/settings-url";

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
