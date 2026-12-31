"use client";

import Link from "next/link";
import { useRef } from "react";

import { ScreenHeading } from "@/components/screen-heading";
import { buttonVariants } from "@/components/ui/button";
import { useFocusAfterUndo } from "@/lib/undo";

/** Takes a screen's place when it has nothing to show, and leads elsewhere. */
export function ScreenNotice({
  title,
  href,
  action,
  children,
}: {
  title: string;
  /** Where the way out leads. */
  href: string;
  /** What the way out is called. */
  action: string;
  children: React.ReactNode;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  useFocusAfterUndo(() => linkRef.current);

  return (
    <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <ScreenHeading className="text-2xl">{title}</ScreenHeading>
      <p className="text-muted-foreground">{children}</p>
      <Link ref={linkRef} href={href} className={buttonVariants()}>
        {action}
      </Link>
    </div>
  );
}
