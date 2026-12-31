import type { Metadata } from "next";

import { ScreenNotice } from "@/components/screen-notice";

export const metadata: Metadata = { title: "Page not found" };

/** Next.js's own 404 page follows the device's theme, not the chosen one. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-6">
      <ScreenNotice
        title="This page isn't here"
        href="/"
        action="Go to your glossaries"
      >
        There is nothing at this address.
      </ScreenNotice>
    </main>
  );
}
