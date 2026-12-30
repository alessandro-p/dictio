import { Skeleton } from "@/components/ui/skeleton";

export function SearchSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading search…</span>
      <Skeleton className="h-11" />
      <Skeleton className="mt-2 h-11" />
    </div>
  );
}
