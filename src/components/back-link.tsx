import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Leads home, from the start of a screen's top row. */
export function BackLink({ ref }: { ref?: React.Ref<HTMLAnchorElement> }) {
  return (
    <Link
      ref={ref}
      href="/"
      aria-label="Back to your glossaries"
      className={buttonVariants({
        variant: "ghost",
        size: "icon",
        className: "-ml-2",
      })}
    >
      <ChevronLeftIcon className="size-5" />
    </Link>
  );
}
