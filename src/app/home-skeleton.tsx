import { Skeleton } from "@/components/ui/skeleton";

export function HomeSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4 md:grid md:grid-cols-2">
      <span className="sr-only">Loading your glossaries…</span>
      <Skeleton className="hidden h-11 md:col-span-2 md:block" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}
