import { cn } from "cn";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import type { Glossary } from "@/lib/storage";

/** Leads to a training session, once the glossary has an entry to train on. */
export function TrainButton({
  glossary,
  variant,
}: { glossary: Glossary } & Pick<
  React.ComponentProps<typeof Button>,
  "variant"
>) {
  const label = `Train ${glossary.name}`;
  if (glossary.entryCount === 0) {
    return (
      <Button disabled variant={variant} aria-label={label}>
        Train
      </Button>
    );
  }
  return (
    <Link
      href={`/train?id=${glossary.id}`}
      aria-label={label}
      className={cn(buttonVariants({ variant }))}
    >
      Train
    </Link>
  );
}
