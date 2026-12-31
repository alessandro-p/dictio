"use client";

import { cn } from "cn";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { useGlossaryId } from "@/lib/glossary-url";

/**
 * Set from a move to another screen until that screen's heading is there, which
 * can take a read of the database.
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
    // Loading a page is no move.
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
      const { focusedBefore } = move;
      move = undefined;
      const focused = document.activeElement;
      // The top bar's links stay, and keep the focus they had.
      if (focused === document.body || focused === focusedBefore) {
        // Next.js scrolls, or goes back to where the person was.
        ref.current?.focus({ preventScroll: true });
      }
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
