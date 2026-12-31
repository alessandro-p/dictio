import { Skeleton } from "@/components/ui/skeleton";

export function YourDataSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading your data…</span>
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-11 w-20" />
      <Skeleton className="h-11 w-20" />
    </div>
  );
}
