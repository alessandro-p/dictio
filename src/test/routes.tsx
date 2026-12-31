import { render } from "@testing-library/react";

import { usePathname } from "@/test/navigation";

/**
 * Opens dictio at a URL and follows its links between routes, showing each
 * route's page between the layout's top bar and its Undo bar.
 */
export async function openRoute(url: string) {
  history.replaceState(null, "", url);
  // Imported here for the storage module of the current test.
  const { default: Home } = await import("@/app/page");
  const { default: GlossaryPage } = await import("@/app/glossary/page");
  const { default: SearchPage } = await import("@/app/search/page");
  const { default: SettingsPage } = await import("@/app/settings/page");
  const { default: TrainPage } = await import("@/app/train/page");
  const { TopBar } = await import("@/components/top-bar");
  const { UndoBar } = await import("@/components/undo-bar");

  function Page() {
    switch (usePathname()) {
      case "/glossary":
        return <GlossaryPage />;
      case "/search":
        return <SearchPage />;
      case "/settings":
        return <SettingsPage />;
      case "/train":
        return <TrainPage />;
      default:
        return <Home />;
    }
  }
  // CSS hides it on a phone, which jsdom doesn't load.
  const { isWideScreen } = await import("@/lib/use-wide-screen");
  return render(
    <>
      {isWideScreen() && <TopBar />}
      <Page />
      <UndoBar />
    </>,
  );
}
