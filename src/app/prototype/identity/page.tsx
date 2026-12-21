// PROTOTYPE (throwaway): three visual directions for dictio applied to the
// screens of variant D, switchable via ?variant=A|B|C, light or dark.

import { Suspense } from "react";
import { Fraunces, Nunito, Source_Sans_3 } from "next/font/google";
import { PrototypeIdentity } from "./prototype-identity";
import "./identity.css";

const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });
const sourceSans = Source_Sans_3({
  variable: "--font-source-sans",
  subsets: ["latin"],
});
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"] });

export default function Page() {
  return (
    <div
      className={`${fraunces.variable} ${sourceSans.variable} ${nunito.variable} flex flex-1 flex-col`}
    >
      <Suspense fallback={<p className="p-4">Loading prototype…</p>}>
        <PrototypeIdentity />
      </Suspense>
    </div>
  );
}
