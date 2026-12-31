"use client";

import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * The floating + of a screen, which says in its label what it adds. Leave
 * `pb-20` at the end of the screen, to scroll the last card clear of it. A wide
 * screen has buttons at its top instead, and needs no such room.
 */
export function PlusButton({
  label,
  ...props
}: { label: string } & Omit<
  React.ComponentProps<typeof Button>,
  "size" | "className" | "children"
>) {
  return (
    <Button
      size="icon"
      aria-label={label}
      className="fixed inset-x-0 bottom-4 z-10 mx-auto size-14 rounded-full shadow-lg"
      {...props}
    >
      <PlusIcon className="size-6" />
    </Button>
  );
}
