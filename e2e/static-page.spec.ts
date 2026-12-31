import { expect, test } from "@playwright/test";

import { GLOSSARY_NAMES, seedGlossaries } from "./seed";

test("home loads as a static page, and shows what is saved once it hydrates", async ({
  page,
}) => {
  await seedGlossaries(page);
  const glossaries = page.getByRole("main").getByRole("heading", { level: 3 });

  // Without dictio's own code, only what the server sent is there.
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("Loading your glossaries…")).toBeAttached();
  await expect(page.getByRole("alert")).toContainText("About your data");
  await expect(glossaries).toHaveCount(0);

  await page.unroute("**/*.js");
  await page.goto("/");
  await expect(glossaries).toHaveText([...GLOSSARY_NAMES].sort());
});
