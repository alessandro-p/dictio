import Link from "next/link";

import { Alert, AlertDescription } from "@/components/ui/alert";

export function PlaygroundBanner() {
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
