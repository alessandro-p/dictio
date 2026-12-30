import { SettingsIcon } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** The gear, which opens Settings. */
export function SettingsLink({ className }: { className?: string }) {
  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className={buttonVariants({ variant: "ghost", size: "icon", className })}
    >
      <SettingsIcon className="size-5" />
    </Link>
  );
}
