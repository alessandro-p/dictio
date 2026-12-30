import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import type { Glossary } from "@/lib/storage";

/** Leads to a training session, once the glossary has an entry to train on. */
export function TrainButton({ glossary }: { glossary: Glossary }) {
  const label = `Train ${glossary.name}`;
  if (glossary.entryCount === 0) {
    return (
      <Button disabled aria-label={label}>
        Train
      </Button>
    );
  }
  return (
    <Link
      href={`/train?id=${glossary.id}`}
      aria-label={label}
      className={buttonVariants()}
    >
      Train
    </Link>
  );
}
