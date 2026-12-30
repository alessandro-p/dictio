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
  return (
    <Link
      href={settingsUrl(sectionId)}
      // Next.js doesn't scroll for a link to the URL the person is already at,
      // as when they follow it, scroll away and follow it again.
      onNavigate={() => document.getElementById(sectionId)?.scrollIntoView()}
      {...props}
    />
  );
}
