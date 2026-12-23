import { Skeleton } from "@/components/ui/skeleton";

export function HomeSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading your glossaries…</span>
      <Skeleton className="h-64" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  );
}
