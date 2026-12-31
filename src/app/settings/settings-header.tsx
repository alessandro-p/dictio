"use client";

import { useRef } from "react";

import { BackLink } from "@/components/back-link";
import { useFocusFollowedSection } from "@/components/settings-section-link";
import { useFocusAfterUndo } from "@/lib/undo";

export function SettingsHeader() {
  const backRef = useRef<HTMLAnchorElement>(null);
  useFocusAfterUndo(() => backRef.current);
  useFocusFollowedSection();

  return (
    <header className="flex items-center gap-1">
      <BackLink ref={backRef} />
      <h1 className="text-2xl md:text-3xl">Settings</h1>
    </header>
  );
}
