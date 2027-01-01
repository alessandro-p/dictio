import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";

const { viewport } = devices["Pixel 7"];

const html = (page: Page) => page.locator("html");

async function choose(page: Page, name: string) {
  await page.goto("/settings");
  await page.getByText(name, { exact: true }).click();
  await expect(page.getByRole("radio", { name })).toBeChecked();
}

for (const { device, name, theme } of [
  { device: "light", name: "Dark", theme: "dark" },
  { device: "dark", name: "Light", theme: "light" },
] as const) {
  test(`${name} on a ${device} device is there before dictio's own code runs`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: device });
    await page.goto("/settings");
    await expect(html(page)).toHaveCSS("color-scheme", device);
    const before = await background(page);

    await choose(page, name);

    await expect(html(page)).toHaveCSS("color-scheme", theme);
    const chosen = await background(page);
    expect(chosen).not.toBe(before);

    // Only the inline script is left to set the theme.
    await page.route("**/*.js", (route) => route.abort());
    for (const path of ["/settings", "/", "/no-such-page"]) {
      await page.goto(path);
      await expect(html(page)).toHaveCSS("color-scheme", theme);
      expect(await background(page)).toBe(chosen);
    }
  });
}

function background(page: Page) {
  return page
    .locator("body")
    .evaluate((body) => getComputedStyle(body).backgroundColor);
}

test("the chosen theme stays through hydration, without errors", async ({
  page,
}) => {
  await choose(page, "Dark");
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.reload({ waitUntil: "networkidle" });

  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(html(page)).toHaveCSS("color-scheme", "dark");
  expect(errors).toEqual([]);
});

test("Match device follows the device while dictio is open", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(html(page)).toHaveCSS("color-scheme", "light");

  await page.emulateMedia({ colorScheme: "dark" });

  await expect(html(page)).toHaveCSS("color-scheme", "dark");
});

/** The banner's way to About your data, followed with the keyboard. */
async function followBannerLink(page: Page) {
  const link = page
    .getByRole("alert")
    .getByRole("link", { name: "About your data" });
  await link.focus();
  await page.keyboard.press("Enter");
}

test.describe("on a phone", () => {
  test.use({ viewport });

  // Each way to the section is a test of its own, so that a failure names it.
  test.describe("after the banner's link, Tab carries on from About your data", () => {
    const expectTabIntoAbout = async (page: Page) => {
      await expect(
        page.getByRole("region", { name: "About your data" }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: "Go to Your data" }),
      ).toBeFocused();
    };

    test("from another screen", async ({ page }) => {
      await page.goto("/");
      await followBannerLink(page);
      await expectTabIntoAbout(page);
    });

    test("from Settings, already at the section's URL", async ({ page }) => {
      await page.goto("/");
      await followBannerLink(page);
      await expectTabIntoAbout(page);

      await followBannerLink(page);
      await expectTabIntoAbout(page);
    });

    test("from a screen that Settings was shown before", async ({ page }) => {
      await page.goto("/");
      await followBannerLink(page);
      await expectTabIntoAbout(page);

      await page.getByRole("link", { name: "Back to your glossaries" }).click();
      // Home's heading takes focus once home is there, also from a link that
      // got it before. Enter would then follow nothing.
      await expect(
        page.getByRole("heading", { level: 1, name: "dictio" }),
      ).toBeFocused();
      await followBannerLink(page);
      await expectTabIntoAbout(page);
    });

    test("from the top of Settings", async ({ page }) => {
      await page.goto("/settings");
      await expect(page.getByRole("radiogroup")).toBeVisible();
      await followBannerLink(page);
      await expectTabIntoAbout(page);
    });
  });

  test("after the link to Your data, Tab carries on from there", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page.getByRole("button", { name: "Export" })).toBeVisible();

    await page.getByRole("link", { name: "Go to Your data" }).press("Enter");

    await expect(
      page.getByRole("region", { name: "Your data", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Export" })).toBeFocused();
  });

  test("Back from a section returns to the top of Settings", async ({
    page,
  }) => {
    await page.goto("/settings");
    await expect(page.getByRole("radiogroup")).toBeVisible();
    await followBannerLink(page);
    await expectAtTop(page.getByRole("heading", { name: "About your data" }));

    await page.goBack();

    await expect(page).toHaveURL("/settings");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("the banner's link lands on About your data", async ({ page }) => {
    const about = page.getByRole("heading", { name: "About your data" });
    const link = page
      .getByRole("alert")
      .getByRole("link", { name: "About your data" });

    // From another screen, from Settings itself, and from outside dictio.
    await page.goto("/");
    await link.click();
    await expect(page).toHaveURL("/settings#about-your-data");
    await expectAtTop(about);

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => top(about)).toBeGreaterThan(200);
    await link.click();
    await expectAtTop(about);

    await page.goto("about:blank");
    await page.goto("/settings#about-your-data");
    await expect(page.getByRole("radiogroup")).toBeAttached();
    await expectAtTop(about);

    await page.getByRole("link", { name: "Go to Your data" }).click();
    await expect(
      page.getByRole("heading", { name: "Your data", exact: true }),
    ).toBeInViewport();
  });
});

/** How far below the top of the window something is, in pixels. */
function top(target: Locator) {
  return target.evaluate((element) => element.getBoundingClientRect().top);
}

async function expectAtTop(target: Locator) {
  await expect.poll(() => top(target)).toBeLessThan(60);
  await expect(target).toBeInViewport();
}
