import { cn } from "cn";
import Link from "next/link";

import { GlossarySummary } from "@/components/glossary-summary";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Glossary } from "@/lib/storage";
import type { Tint } from "@/lib/tints";

// Written out in full, because Tailwind only finds whole class names.
const TINT_CLASSES: Record<Tint, string> = {
  coral: "bg-tint-coral",
  green: "bg-tint-green",
  blue: "bg-tint-blue",
  violet: "bg-tint-violet",
  amber: "bg-tint-amber",
  pink: "bg-tint-pink",
};

export function GlossaryCard({ glossary }: { glossary: Glossary }) {
  return (
    <Card className={cn("relative", TINT_CLASSES[glossary.tint])}>
      <CardHeader>
        <CardTitle>
          <h3 className="text-lg">
            {/* Its ::after makes the whole card tappable, while a screen
                reader hears only the name. */}
            <Link
              href={`/glossary?id=${glossary.id}`}
              className="flex min-h-11 items-center wrap-anywhere after:absolute after:inset-0"
            >
              {glossary.name}
            </Link>
          </h3>
        </CardTitle>
        <CardDescription>
          <GlossarySummary glossary={glossary} />
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
