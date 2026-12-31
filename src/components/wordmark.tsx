import Image from "next/image";

import logo from "@/app/icon.svg";

/** The logo, this many pixels wide, beside dictio's name. */
export function Wordmark({ size = 40 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <Image src={logo} alt="" width={size} height={size} loading="eager" />
      dictio
    </span>
  );
}
