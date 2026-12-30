"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Alert, AlertDescription } from "@/components/ui/alert";

/** On every screen but training, which has nothing to distract from it. */
export function PlaygroundBanner() {
  if (usePathname() === "/train") return null;

  return (
    <Alert className="rounded-none border-x-0 border-t-0">
      <AlertDescription>
        Experimental playground: your data stays in this browser and can be
        lost.{" "}
        <Link href="/settings" className="font-medium text-foreground">
          About your data
        </Link>
      </AlertDescription>
    </Alert>
  );
}
