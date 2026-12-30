import { expect, test, type Page } from "@playwright/test";

test("headings are in Nunito 800, served by dictio itself", async ({
  page,
  baseURL,
}) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await page.goto("/");

  for (const name of ["dictio", "New glossary", "Your glossaries"]) {
    const heading = page.getByRole("heading", { name });
    await expect(heading).toHaveCSS("font-weight", "800");
    await expect(heading).toHaveCSS("font-family", /^"?Nunito\b/);
  }
  await page.evaluate(() => document.fonts.ready);
  expect(fonts).not.toEqual([]);
  expect(fonts.map((font) => new URL(font).origin)).toEqual(
    fonts.map(() => baseURL),
  );
});

test("a dialog's title is as heavy as any heading", async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException("Storage is blocked", "SecurityError");
    };
  });
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "dictio can't store data in this browser.",
    }),
  ).toHaveCSS("font-weight", "800");
});

test("icons are drawn with a 2.5 stroke", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("svg.lucide").first()).toHaveCSS(
    "stroke-width",
    "2.5px",
  );
});

test("the logo is the favicon, and sits beside the name", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const favicons = page.locator('link[rel="icon"]');
  await expect(favicons).toHaveCount(1);
  const favicon = await request.get(await href(page, 'link[rel="icon"]'));
  expect(favicon.headers()["content-type"]).toBe("image/svg+xml");

  const logo = page
    .getByRole("heading", { level: 1, name: "dictio" })
    .locator("img");
  await expect(logo).toBeVisible();
  const src = await logo.evaluate((img: HTMLImageElement) => img.src);
  expect(await (await request.get(src)).text()).toBe(await favicon.text());
  await expect
    .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test("the manifest has what Chrome needs to install dictio", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const manifestUrl = await href(page, 'link[rel="manifest"]');
  const manifest = await (await request.get(manifestUrl)).json();
  expect(manifest).toMatchObject({
    name: "dictio",
    short_name: "dictio",
    start_url: "/",
    display: "standalone",
    theme_color: expect.stringMatching(/^#/),
    background_color: expect.stringMatching(/^#/),
  });

  const icons: { src: string; sizes: string; purpose?: string }[] =
    manifest.icons;
  expect(icons.map(({ sizes, purpose }) => [sizes, purpose])).toEqual([
    ["192x192", "any"],
    ["512x512", "any"],
    ["512x512", "maskable"],
  ]);
  for (const { src, sizes } of icons) {
    expect(await imageSize(page, src)).toBe(sizes);
  }
});

test("an iPhone gets a 180px icon for its Home Screen", async ({ page }) => {
  await page.goto("/");

  const icon = await href(page, 'link[rel="apple-touch-icon"]');
  expect(await imageSize(page, icon)).toBe("180x180");
});

/** Where a link in the page's head points. */
async function href(page: Page, selector: string) {
  return page.locator(selector).evaluate((link: HTMLLinkElement) => link.href);
}

/** An image's real size, once the browser has loaded and decoded it. */
function imageSize(page: Page, src: string) {
  return page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return `${image.naturalWidth}x${image.naturalHeight}`;
  }, src);
}
