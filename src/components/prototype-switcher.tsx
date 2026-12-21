"use client";

// PROTOTYPE (throwaway): floating bar that cycles ?variant= on a prototype route.

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: { key: string; name: string }[];
  current: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const index = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const label = variants[index];

  useEffect(() => {
    const go = (step: number) => {
      const next = variants[(index + step + variants.length) % variants.length];
      if (next)
        router.replace(`${pathname}?variant=${next.key}`, { scroll: false });
    };
    const onKey = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      if (ev.key === "ArrowLeft") go(-1);
      if (ev.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, variants, pathname, router]);

  if (process.env.NODE_ENV === "production") return null;

  const go = (step: number) => {
    const next = variants[(index + step + variants.length) % variants.length];
    if (next)
      router.replace(`${pathname}?variant=${next.key}`, { scroll: false });
  };

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-foreground px-2 py-1 text-sm text-background shadow-xl">
      <button
        className="px-2 py-1"
        aria-label="Previous variant"
        onClick={() => go(-1)}
      >
        ←
      </button>
      <span className="px-2 font-medium whitespace-nowrap">
        {label?.key} ({label?.name})
      </span>
      <button
        className="px-2 py-1"
        aria-label="Next variant"
        onClick={() => go(1)}
      >
        →
      </button>
    </div>
  );
}
