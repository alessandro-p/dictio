import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { collectDownloads } from "@/test/downloads";
import { press } from "@/test/entry-form";
import { openRoute } from "@/test/routes";
import { saveGlossary } from "@/test/saved-glossary";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Settings, with Your data loaded. */
async function openYourData() {
  const page = await openRoute("/settings");
  await screen.findByRole("button", { name: "Export" });
  return page;
}

/** What Your data says about the last export. */
const lastExport = () =>
  within(screen.getByRole("region", { name: "Your data" })).getByRole("status")
    .textContent;

test("Export downloads every glossary and entry in one file, as the app orders them", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  vi.setSystemTime(new Date(2026, 2, 5, 12));
  await saveGlossary([], "Zurich");
  await saveGlossary(
    [
      { term: "mela", translations: ["apple"] },
      {
        term: "École",
        translations: ["school", "academy"],
        exampleSentences: ["Vado a scuola.", "A scuola!"],
        note: "Two\nlines",
        tags: ["places", "Basics"],
      },
    ],
    "Rome",
  );
  await openYourData();
  await expectNoAxeViolations();

  await press(user, "Export");

  await vi.waitFor(() => expect(downloads).toHaveLength(1));
  expect(downloads[0]?.name).toBe("dictio-2026-03-05.json");
  expect(JSON.parse((await downloads[0]?.text()) ?? "")).toEqual({
    version: 1,
    glossaries: [
      {
        name: "Rome",
        firstLanguage: "it",
        destinationLanguage: "en",
        tint: "green",
        entries: [
          {
            term: "École",
            translations: ["school", "academy"],
            exampleSentences: ["Vado a scuola.", "A scuola!"],
            note: "Two\nlines",
            tags: ["places", "Basics"],
          },
          {
            term: "mela",
            translations: ["apple"],
            exampleSentences: [],
            note: "",
            tags: [],
          },
        ],
      },
      {
        name: "Zurich",
        firstLanguage: "it",
        destinationLanguage: "en",
        tint: "coral",
        entries: [],
      },
    ],
  });

  // The same data gives the same file.
  await press(user, "Export");
  await vi.waitFor(() => expect(downloads).toHaveLength(2));
  expect(await downloads[1]?.text()).toBe(await downloads[0]?.text());
});

test("Your data says when the last export was, by the person's own calendar", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  // Late on the 5th in New York is already the 6th in UTC.
  vi.stubEnv("TZ", "America/New_York");
  vi.setSystemTime(new Date("2026-03-06T04:30:00Z"));
  const page = await openYourData();
  expect(lastExport()).toBe("Last export: never");

  await press(user, "Export");

  await vi.waitFor(() => expect(lastExport()).toBe("Last export: today"));
  expect(downloads.map(({ name }) => name)).toEqual(["dictio-2026-03-05.json"]);
  page.unmount();

  // An hour later it is the next day, and in between the clocks go forward.
  for (const { now, text } of [
    { now: "2026-03-06T05:30:00Z", text: "Last export: yesterday" },
    { now: "2026-03-17T04:30:00Z", text: "Last export: 12 days ago" },
    // The person has since flown west, or put their clock right.
    { now: "2026-03-04T12:00:00Z", text: "Last export: today" },
  ]) {
    vi.setSystemTime(new Date(now));
    const later = await openYourData();
    expect(lastExport()).toBe(text);
    later.unmount();
  }
});

test("the time since the last export moves on while Settings stays open", async () => {
  const user = userEvent.setup();
  collectDownloads();
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date(2026, 2, 5, 23, 59));
  await openYourData();
  await press(user, "Export");
  await vi.waitFor(() => expect(lastExport()).toBe("Last export: today"));

  act(() => vi.advanceTimersByTime(2 * 60_000));

  expect(lastExport()).toBe("Last export: yesterday");
});

const alert = () => screen.queryByRole("alert")?.textContent;

test("an export that can't read everything downloads and records nothing, and says so", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openYourData();
  const failure =
    "Couldn't export your data. Nothing was downloaded. Try again.";
  // The glossaries can still be read.
  const failedRead = vi
    .spyOn(IDBIndex.prototype, "getAll")
    .mockImplementation(() => {
      throw new DOMException("The disk is broken", "UnknownError");
    });

  await press(user, "Export");

  await vi.waitFor(() => expect(alert()).toBe(failure));
  expect(lastExport()).toBe("Last export: never");
  expect(downloads).toEqual([]);
  await expectNoAxeViolations();

  failedRead.mockRestore();
  await press(user, "Export");

  await vi.waitFor(() => expect(lastExport()).toBe("Last export: today"));
  expect(alert()).toBeUndefined();
  expect(downloads).toHaveLength(1);
  expect(await downloads[0]?.text()).toContain("casa");
});

test.each([
  { before: "no export", hasExported: false },
  { before: "an export the same day", hasExported: true },
])(
  "an export failure goes once a later export succeeds in another tab, after $before",
  async ({ hasExported }) => {
    const user = userEvent.setup();
    collectDownloads();
    vi.setSystemTime(new Date(2026, 2, 5, 12));
    await saveGlossary([{ term: "casa" }]);
    await openYourData();
    vi.resetModules();
    const otherTab = await import("@/lib/storage");
    if (hasExported) {
      await otherTab.recordExport("2026-03-05");
      await vi.waitFor(() => expect(lastExport()).toBe("Last export: today"));
    }
    const failedRead = vi
      .spyOn(IDBIndex.prototype, "getAll")
      .mockImplementation(() => {
        throw new DOMException("The disk is broken", "UnknownError");
      });
    await press(user, "Export");
    await vi.waitFor(() => expect(alert()).toBeDefined());
    failedRead.mockRestore();

    vi.setSystemTime(new Date(2026, 2, 5, 13));
    await otherTab.recordExport("2026-03-05");

    await vi.waitFor(() => expect(alert()).toBeUndefined());
    expect(lastExport()).toBe("Last export: today");
  },
);

test("a full disk doesn't stop an export, only its date from being kept", async () => {
  const user = userEvent.setup();
  const downloads = collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openYourData();
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });

  await press(user, "Export");

  await vi.waitFor(() =>
    expect(alert()).toBe(
      "Your data was exported, but dictio couldn't save the date.",
    ),
  );
  expect(downloads).toHaveLength(1);
  expect(lastExport()).toBe("Last export: never");
});

test("tapping Export again while it exports downloads one file", async () => {
  const downloads = collectDownloads();
  await saveGlossary([{ term: "casa" }]);
  await openYourData();
  const button = screen.getByRole("button", { name: "Export" });

  fireEvent.click(button);
  fireEvent.click(button);

  await vi.waitFor(() => expect(lastExport()).toBe("Last export: today"));
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(downloads).toHaveLength(1);
});
