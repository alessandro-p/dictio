// PROTOTYPE (throwaway): three navigation models for dictio's screens,
// switchable via ?variant=A|B|C, on a phone-width frame with in-memory data.

import { Suspense } from "react";
import { PrototypeScreens } from "./prototype-screens";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-4">Loading prototype…</p>}>
      <PrototypeScreens />
    </Suspense>
  );
}
