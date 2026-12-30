import { Skeleton } from "@/components/ui/skeleton";

export function TrainSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading your training session…</span>
      <Skeleton className="h-11" />
      <Skeleton className="h-28" />
    </div>
  );
}
