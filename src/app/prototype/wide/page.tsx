// PROTOTYPE (throwaway): three wide-screen layouts for dictio's screens,
// switchable via ?variant=A|B|C, in the Playful identity with in-memory data.
// Below 768px every variant falls back to the phone layout (variant D).

import { Suspense } from "react";
import { Nunito } from "next/font/google";
import { PrototypeWide } from "./prototype-wide";
import "../identity/identity.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"] });

export default function Page() {
  return (
    <div className={nunito.variable}>
      <Suspense fallback={<p className="p-4">Loading prototype…</p>}>
        <PrototypeWide />
      </Suspense>
    </div>
  );
}
