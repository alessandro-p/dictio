import Image from "next/image";

import logo from "@/app/icon.svg";

/** The logo beside dictio's name. */
export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <Image src={logo} alt="" width={40} height={40} loading="eager" />
      dictio
    </span>
  );
}
