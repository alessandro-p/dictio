"use client";

import { useRef } from "react";

import { BackLink } from "@/components/back-link";
import { ScreenHeading } from "@/components/screen-heading";
import { useFocusFollowedSection } from "@/components/settings-section-link";
import { useFocusAfterUndo } from "@/lib/undo";

export function SettingsHeader() {
  const backRef = useRef<HTMLAnchorElement>(null);
  useFocusAfterUndo(() => backRef.current);
  useFocusFollowedSection();

  return (
    <header className="flex items-center gap-1">
      <BackLink ref={backRef} />
      <ScreenHeading className="text-2xl md:text-3xl">Settings</ScreenHeading>
    </header>
  );
}
