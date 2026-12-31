import { expect, test } from "@playwright/test";

import { addEntry } from "./new-entry";
import { createGlossary } from "./new-glossary";

const POLICY = [
  "default-src 'self'",
  "connect-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
];

test("every response carries the policy", async ({ page }) => {
  const policies = new Map<string, string | undefined>();
  page.on("response", (response) => {
    policies.set(
      new URL(response.url()).pathname,
      response.headers()["content-security-policy"],
    );
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.goto("/not-a-page", { waitUntil: "networkidle" });
  await page.goto("/manifest.webmanifest");

  // The page, its scripts, styles and fonts, a 404 and the manifest.
  expect([...policies.keys()]).toEqual(
    expect.arrayContaining([
      "/",
      expect.stringMatching(/\.js$/),
      expect.stringMatching(/\.css$/),
      expect.stringMatching(/\.woff2$/),
      "/not-a-page",
      "/manifest.webmanifest",
    ]),
  );
  for (const [path, policy] of policies) {
    expect(policy?.split("; "), path).toEqual(POLICY);
  }
});

test("dictio works within the policy", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(
    page.getByRole("heading", { name: "Welcome to dictio" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

// A violation needn't show or reach the console: a library may catch it.
test("no page breaks the policy while it loads and is used", async ({
  page,
}) => {
  const violations: string[] = [];
  await page.exposeFunction("reportViolation", (violation: string) =>
    violations.push(violation),
  );
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const { reportViolation } = window as unknown as {
        reportViolation: (violation: string) => void;
      };
      reportViolation(
        `${location.pathname}: ${event.effectiveDirective} ${event.blockedURI}`,
      );
    });
  });
  // Loads each page itself: a library may try something once per load, so a
  // page reached by a link could go without.
  await page.goto("/");
  await createGlossary(page, "Trip to Rome");
  await addEntry(page, "casa", "house");
  const term = page.getByRole("heading", { name: "casa" });
  await expect(term).toBeVisible();
  await page.reload();
  await expect(term).toBeVisible();

  await page.getByRole("link", { name: "Train Trip to Rome" }).click();
  const reveal = page.getByRole("button", { name: "Show translations" });
  await expect(reveal).toBeVisible();
  await page.reload();
  await reveal.click();
  await page.getByRole("button", { name: "I knew it" }).click();
  await expect(
    page.getByRole("heading", { name: "You knew 1 of 1" }),
  ).toBeVisible();

  await page.goto("/search");
  await page.getByRole("searchbox").fill("house");
  await expect(page.getByRole("button", { name: "Edit casa" })).toBeVisible();

  await page.goto("/settings");
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();

  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Trip to Rome", exact: true }),
  ).toBeVisible();

  expect(violations).toEqual([]);
});

test("a request to another origin never leaves the browser", async ({
  page,
}) => {
  const requested: string[] = [];
  await page.context().route("https://example.com/**", (route) => {
    requested.push(route.request().url());
    return route.fulfill({
      body: "",
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/");

  const blocked = await page.evaluate(async () => {
    const directives: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) =>
      directives.push(event.effectiveDirective),
    );
    const outcome = await fetch("https://example.com/collect").then(
      () => "sent",
      () => "refused",
    );
    await new Promise((resolve) => {
      const image = new Image();
      image.onload = image.onerror = resolve;
      image.src = "https://example.com/pixel.png";
    });
    return { outcome, directives };
  });

  expect(blocked).toEqual({
    outcome: "refused",
    directives: ["connect-src", "img-src"],
  });
  expect(requested).toEqual([]);
});
