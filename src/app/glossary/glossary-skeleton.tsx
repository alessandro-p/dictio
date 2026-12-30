import { Skeleton } from "@/components/ui/skeleton";

export function GlossarySkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading your glossary…</span>
      <Skeleton className="h-11" />
      <Skeleton className="h-5 w-1/2" />
    </div>
  );
}
