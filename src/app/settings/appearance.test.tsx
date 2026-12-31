import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";
import { fakeDevice } from "@/test/device";

vi.mock("next/font/google", () => ({
  Nunito: () => ({ variable: "font-sans" }),
}));

beforeEach(() => localStorage.clear());

/** Settings inside the root layout, which is what puts the theme on the page. */
async function openSettings() {
  history.replaceState(null, "", "/settings");
  const { default: RootLayout } = await import("@/app/layout");
  const { default: SettingsPage } = await import("./page");
  render(
    <RootLayout params={Promise.resolve({})}>
      <SettingsPage />
    </RootLayout>,
    { container: document },
  );
  return screen.findByRole("radiogroup", { name: "Appearance" });
}

/** Loads the page again, up to what the browser first paints. */
function reloadUpToFirstPaint() {
  const script = document.head.querySelector("script")?.textContent ?? "";
  cleanup();
  vi.resetModules();
  document.documentElement.className = "";
  // React puts the script in the HTML for the browser to run, and doesn't run
  // it itself.
  new Function(script)();
}

const shownTheme = () =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";

const choice = (name: string) => screen.getByRole("radio", { name });

const chosen = () =>
  screen.getByRole("radio", { checked: true }).closest("label")?.textContent;

test("Appearance starts on Match device, and follows the device", async () => {
  const changeDevice = fakeDevice("dark");

  const group = await openSettings();

  expect(
    within(group)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")?.textContent),
  ).toEqual(["Light", "Dark", "Match device"]);
  expect(chosen()).toBe("Match device");
  expect(shownTheme()).toBe("dark");
  await expectNoAxeViolations();

  changeDevice({ mode: "light" });
  expect(shownTheme()).toBe("light");
});

test.each([
  { device: "light", name: "Dark", theme: "dark" },
  { device: "dark", name: "Light", theme: "light" },
] as const)(
  "choosing $name on a $device device applies at once, and from the first paint after a reload",
  async ({ device, name, theme }) => {
    const user = userEvent.setup();
    const changeDevice = fakeDevice(device);
    await openSettings();
    expect(shownTheme()).toBe(device);

    await user.click(screen.getByText(name));

    expect(shownTheme()).toBe(theme);
    expect(chosen()).toBe(name);
    // The device no longer has a say.
    changeDevice({ mode: theme });
    changeDevice({ mode: device });
    expect(shownTheme()).toBe(theme);

    reloadUpToFirstPaint();

    expect(shownTheme()).toBe(theme);
    await openSettings();
    expect(chosen()).toBe(name);
    expect(shownTheme()).toBe(theme);
  },
);

test("going back to Match device follows the device again, also after a reload", async () => {
  const user = userEvent.setup();
  fakeDevice("light");
  await openSettings();
  await user.click(choice("Dark"));

  await user.click(choice("Match device"));

  expect(shownTheme()).toBe("light");
  fakeDevice("dark");
  reloadUpToFirstPaint();
  expect(shownTheme()).toBe("dark");
  await openSettings();
  expect(chosen()).toBe("Match device");
});

test("the arrow keys choose too", async () => {
  const user = userEvent.setup();
  fakeDevice("light");
  await openSettings();
  act(() => choice("Match device").focus());

  await user.keyboard("{ArrowUp}");

  await waitFor(() => expect(document.activeElement).toBe(choice("Dark")));
  expect(chosen()).toBe("Dark");
  expect(shownTheme()).toBe("dark");
});

test("a choice made in another tab applies in this one", async () => {
  fakeDevice("light");
  await openSettings();

  act(() => {
    localStorage.setItem("theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
  });

  expect(shownTheme()).toBe("dark");
  expect(chosen()).toBe("Dark");
});

test("a stored value that isn't a choice counts as Match device", async () => {
  fakeDevice("dark");
  localStorage.setItem("theme", "sepia");

  await openSettings();

  expect(chosen()).toBe("Match device");
  expect(shownTheme()).toBe("dark");
  reloadUpToFirstPaint();
  expect(shownTheme()).toBe("dark");
});

test("a choice that can't be stored still applies, until the page is reloaded", async () => {
  const user = userEvent.setup();
  fakeDevice("light");
  await openSettings();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });

  await user.click(choice("Dark"));

  expect(shownTheme()).toBe("dark");
  expect(chosen()).toBe("Dark");
});

test("a choice that can be stored replaces one that couldn't", async () => {
  const user = userEvent.setup();
  fakeDevice("light");
  await openSettings();
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new DOMException("The disk is full", "QuotaExceededError");
  });
  await user.click(choice("Dark"));

  await user.click(choice("Light"));

  expect(chosen()).toBe("Light");
  expect(shownTheme()).toBe("light");
  reloadUpToFirstPaint();
  expect(shownTheme()).toBe("light");
});

test("a browser that blocks localStorage still follows the device", async () => {
  fakeDevice("dark");
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });

  await openSettings();

  expect(chosen()).toBe("Match device");
  expect(shownTheme()).toBe("dark");
  reloadUpToFirstPaint();
  expect(shownTheme()).toBe("dark");
});
