/**
 * What dictio uses of `next/link`, over jsdom's own history. Without Next.js's
 * router the real one does nothing when clicked, so vitest.setup.ts puts this
 * in its place.
 */
import type NextLink from "next/link";

import { useRouter } from "@/test/navigation";

type LinkProps = Omit<React.ComponentProps<typeof NextLink>, "href"> & {
  href: string;
};

export default function Link({
  href,
  replace = false,
  onNavigate,
  children,
  ...props
}: LinkProps) {
  const router = useRouter();

  return (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        event.preventDefault();
        let isPrevented = false;
        onNavigate?.({ preventDefault: () => (isPrevented = true) });
        if (isPrevented) return;
        if (replace) router.replace(href);
        else router.push(href);
      }}
    >
      {children}
    </a>
  );
}
