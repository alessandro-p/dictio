"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { useGlossaryId } from "@/lib/glossary-url";

/**
 * Unset until the first move to another screen, as loading a page is none.
 * `focusedBefore` is what had focus at the last move, until a heading has seen
 * to it, which can take a read of the database.
 */
let move: { focusedBefore: Element | null } | undefined;

/**
 * Notes each move to another screen, for its heading to take focus. Goes before
 * the screens in the layout, so that it does so before they focus anything.
 */
export function ScreenMoves() {
  // Opening a sheet or following a link to a section leaves both as they are.
  const screen = `${usePathname()} ${useGlossaryId()}`;
  const lastScreen = useRef(screen);

  useLayoutEffect(() => {
    if (lastScreen.current === screen) return;
    lastScreen.current = screen;
    move = { focusedBefore: document.activeElement };
  }, [screen]);

  return null;
}

/**
 * The `<h1>` of a screen. Takes focus when the person moves to the screen, unless
 * something there takes it, so that Tab and a screen reader go on from its start.
 */
export function ScreenHeading({
  className,
  children,
  ...props
}: React.ComponentProps<"h1">) {
  const ref = useRef<HTMLHeadingElement>(null);

  // Next.js keeps the screen after the person leaves it, and runs this again
  // when they come back.
  useEffect(() => {
    // Once the screen's other effects have run, as one of them may take focus.
    queueMicrotask(() => {
      if (!move) return;
      const focused = document.activeElement;
      // The top bar's links stay, and keep the focus they had. A screen shown
      // again has what it had, heading included, until it has read the database.
      // What then takes its place finds focus on `<body>`.
      if (focused === document.body || focused === move.focusedBefore) {
        // Next.js scrolls, or goes back to where the person was.
        ref.current?.focus({ preventScroll: true });
      }
      move.focusedBefore = null;
    });
  }, []);

  return (
    <h1
      ref={ref}
      tabIndex={-1}
      // Browsers don't agree on when to outline what a script focuses, so a tap
      // could leave an outline. Nothing can be done here with the keyboard.
      className={cn("outline-none", className)}
      {...props}
    >
      {children}
    </h1>
  );
}
