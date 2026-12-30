import { render } from "@testing-library/react";

import { usePathname } from "@/test/navigation";

/**
 * Opens dictio at a URL and follows its links between routes, showing each
 * route's client leaf. The Server Component around it is only a frame.
 */
export async function openRoute(url: string) {
  history.replaceState(null, "", url);
  // Imported here for the storage module of the current test.
  const { HomeGlossaries } = await import("@/app/home-glossaries");
  const { GlossaryScreen } = await import("@/app/glossary/glossary-screen");

  function Routes() {
    return (
      <main>
        {usePathname() === "/glossary" ? (
          <GlossaryScreen />
        ) : (
          <HomeGlossaries />
        )}
      </main>
    );
  }
  return render(<Routes />);
}
