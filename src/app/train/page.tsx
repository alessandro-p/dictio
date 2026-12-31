import type { Metadata } from "next";
import { Suspense } from "react";

import { TrainScreen } from "./train-screen";
import { TrainSkeleton } from "./train-skeleton";

export const metadata: Metadata = { title: "Training" };

export default function TrainPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col p-4">
      <Suspense fallback={<TrainSkeleton />}>
        <TrainScreen />
      </Suspense>
    </main>
  );
}
