import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Leads to a search of every glossary, and looks like the field it leads to. */
export function SearchLink({
  className,
  ...props
}: Pick<React.ComponentProps<typeof Link>, "className" | "onNavigate">) {
  return (
    <Link
      {...props}
      href="/search"
      className={cn(
        buttonVariants({ variant: "outline" }),
        "justify-start border-input px-3 text-base font-normal text-muted-foreground",
        className,
      )}
    >
      <SearchIcon />
      Search every glossary
    </Link>
  );
}
