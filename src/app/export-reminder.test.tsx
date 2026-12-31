import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { collectDownloads } from "@/test/downloads";
import { press } from "@/test/entry-form";
import { findPlusButton } from "@/test/new-glossary";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

afterEach(() => {
  vi.useRealTimers();
});

/** Home, with everything on it loaded. */
async function openHome() {
  const page = await openRoute("/");
  await findPlusButton();
  return page;
}

const reminder = () =>
  screen.queryByRole("region", { name: "Back up your data" });

const inReminder = () =>
  within(screen.getByRole("region", { name: "Back up your data" }));

const glossariesHeading = () =>
  screen.getByRole("heading", { name: "Your glossaries" });

test("with entries and no export yet, home's reminder exports and then goes", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  vi.setSystemTime(new Date(2026, 2, 5, 12));
  await saveGlossary([{ term: "casa" }]);
  await openHome();
  expect(
    inReminder().getByText(/^You haven't exported your data yet\./),
  ).toBeTruthy();
  await expectNoAxeViolations();

  await user.click(inReminder().getByRole("button", { name: "Export" }));

  await waitFor(() => expect(reminder()).toBeNull());
  expect(downloads.map(({ name }) => name)).toEqual(["dictio-2026-03-05.json"]);
  expect(await downloads[0]?.text()).toContain("casa");
  // It had focus.
  expect(document.activeElement).toBe(glossariesHeading());
  await expectNoAxeViolations();
});

test("without entries there is no reminder", async () => {
  const page = await openHome();
  expect(reminder()).toBeNull();
  page.unmount();

  await saveGlossary([]);
  await openHome();

  await screen.findByRole("heading", { name: "Trip to Rome" });
  expect(reminder()).toBeNull();
});

test("the reminder comes back 30 days after an export", async () => {
  const user = userEvent.setup();
  collectDownloads();
  vi.setSystemTime(new Date(2026, 2, 5, 23));
  await saveGlossary([{ term: "casa" }]);
  const page = await openHome();
  await press(user, "Export");
  await waitFor(() => expect(reminder()).toBeNull());
  page.unmount();

  vi.setSystemTime(new Date(2026, 3, 3, 23));
  const dayBefore = await openHome();
  expect(reminder()).toBeNull();
  dayBefore.unmount();

  vi.setSystemTime(new Date(2026, 3, 4, 1));
  await openHome();
  expect(
    inReminder().getByText(/^Your last export was 30 days ago\./),
  ).toBeTruthy();
});

test("dismissing the reminder hides it for 30 days", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  vi.setSystemTime(new Date(2026, 2, 5, 23));
  await saveGlossary([{ term: "casa" }]);
  const page = await openHome();

  await user.click(
    inReminder().getByRole("button", { name: "Dismiss for 30 days" }),
  );

  await waitFor(() => expect(reminder()).toBeNull());
  expect(document.activeElement).toBe(glossariesHeading());
  expect(downloads).toEqual([]);
  page.unmount();

  vi.setSystemTime(new Date(2026, 3, 3, 23));
  const dayBefore = await openHome();
  expect(reminder()).toBeNull();
  dayBefore.unmount();

  vi.setSystemTime(new Date(2026, 3, 4, 1));
  await openHome();
  expect(reminder()).not.toBeNull();
});

test("an export in Settings makes the reminder go", async () => {
  const user = userEvent.setup();
  collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openHome();
  expect(reminder()).not.toBeNull();
  await user.click(screen.getByRole("link", { name: "Settings" }));
  await user.click(await screen.findByRole("button", { name: "Export" }));
  await screen.findByText("Last export: today");

  await user.click(
    screen.getByRole("link", { name: "Back to your glossaries" }),
  );

  await findPlusButton();
  expect(reminder()).toBeNull();
});

test.each([
  { focused: "the reminder", outcome: "moves on to the glossaries" },
  { focused: "another link", outcome: "stays there" },
])(
  "an export in another tab makes the reminder go, and focus on $focused $outcome",
  async ({ focused }) => {
    await saveGlossary([{ term: "casa" }]);
    await openHome();
    const search = screen.getByRole("link", { name: "Search every glossary" });
    act(() =>
      (focused === "the reminder"
        ? inReminder().getByRole("button", { name: "Export" })
        : search
      ).focus(),
    );

    vi.resetModules();
    const otherTab = await import("@/lib/storage");
    const { today } = await import("@/lib/calendar-date");
    await otherTab.recordExport(today());

    await waitFor(() => expect(reminder()).toBeNull());
    expect(document.activeElement).toBe(
      focused === "the reminder" ? glossariesHeading() : search,
    );
  },
);

// Cache Components keeps a visited route mounted inside a hidden <Activity>.
test.each([
  { focused: "nowhere" },
  // As when leaving by the browser's Back or Forward.
  { focused: "in it" },
])(
  "a reminder that goes while home is hidden leaves focus alone, with focus $focused as home was left",
  async ({ focused }) => {
    await saveGlossary([{ term: "casa" }]);
    const { HomeGlossaries } = await import("./home-glossaries");
    const home = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <main>
          <HomeGlossaries />
        </main>
      </Activity>
    );
    const page = render(home("visible"));
    await findPlusButton();
    const button = inReminder().getByRole("button", { name: "Export" });
    if (focused === "in it") act(() => button.focus());

    page.rerender(home("hidden"));
    // A browser takes focus from what is hidden, which jsdom doesn't.
    act(() => button.blur());
    const { recordExport } = await import("@/lib/storage");
    const { today } = await import("@/lib/calendar-date");
    await act(() => recordExport(today()));
    page.rerender(home("visible"));

    await waitFor(() => expect(reminder()).toBeNull());
    expect(document.activeElement).toBe(document.body);
  },
);

test("a failed export or dismissal says so, and the reminder stays", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openHome();
  const failedRead = vi
    .spyOn(IDBIndex.prototype, "getAll")
    .mockImplementation(() => {
      throw new DOMException("The disk is broken", "UnknownError");
    });
  const failedWrite = vi
    .spyOn(IDBObjectStore.prototype, "put")
    .mockImplementation(() => {
      throw new DOMException("The disk is full", "QuotaExceededError");
    });

  await press(user, "Export");
  expect((await inReminder().findByRole("alert")).textContent).toBe(
    "Couldn't export your data. Nothing was downloaded. Try again.",
  );
  expect(downloads).toEqual([]);

  await press(user, "Dismiss for 30 days");
  await waitFor(() =>
    expect(inReminder().getByRole("alert").textContent).toBe(
      "Couldn't dismiss this. Try again.",
    ),
  );
  await expectNoAxeViolations();

  failedRead.mockRestore();
  failedWrite.mockRestore();
  await press(user, "Dismiss for 30 days");
  await waitFor(() => expect(reminder()).toBeNull());
});

test("a failed export after a failed dismissal says that the export failed", async () => {
  const user = userEvent.setup();
  collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openHome();
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });
  vi.spyOn(IDBIndex.prototype, "getAll").mockImplementation(() => {
    throw new DOMException("The disk is broken", "UnknownError");
  });
  await press(user, "Dismiss for 30 days");
  await waitFor(() =>
    expect(inReminder().getByRole("alert").textContent).toBe(
      "Couldn't dismiss this. Try again.",
    ),
  );

  await press(user, "Export");

  await waitFor(() =>
    expect(inReminder().getByRole("alert").textContent).toBe(
      "Couldn't export your data. Nothing was downloaded. Try again.",
    ),
  );
});
