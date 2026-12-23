import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  removeUnlisted,
  renderScreenshots,
  type ScreenshotsOutput,
} from "./screenshots";

const render = (
  overrides: Partial<ScreenshotsOutput>,
  saved: string[] = [],
): string =>
  renderScreenshots(
    { summary: "Adds a banner.", screenshots: [], missed: [], ...overrides },
    (file) => saved.includes(file),
    "https://run",
    "abc123",
  );

describe("renderScreenshots", () => {
  it("links each saved screenshot under shots/, the path gh attaches", () => {
    const body = render(
      { screenshots: [{ file: "desktop.png", caption: "Desktop [1280]" }] },
      ["desktop.png"],
    );

    expect(body).toContain(
      "**Desktop [1280]**\n\n![Desktop 1280](shots/desktop.png)",
    );
    expect(body).not.toContain("Not captured");
  });

  it("says which screens it missed, and names files that were never saved", () => {
    const body = render({
      screenshots: [{ file: "gone.png", caption: "Mobile home" }],
      missed: [{ screen: "Error notice", reason: "It never showed." }],
    });

    expect(body).not.toContain("shots/gone.png");
    expect(body).toContain(
      "### Not captured\n\n- Error notice: It never showed.\n- Mobile home: `gone.png` was listed but never saved.",
    );
  });

  it("posts only the summary when nothing visible changed", () => {
    expect(render({ summary: "Nothing visible changed." })).toMatch(
      /^## Screenshots\n\nNothing visible changed\.\n\n---\n/,
    );
  });

  it("names the commit and links the run's logs", () => {
    const body = render({});

    expect(body).toContain("the build of abc123");
    expect(body).toContain("([logs](https://run))");
  });

  it("is marked as the factory's, so a rework doesn't read it as a request", () => {
    expect(render({})).toContain("<!-- factory -->");
  });
});

describe("removeUnlisted", () => {
  it("keeps only the screenshots the report lists", () => {
    const shots = mkdtempSync(join(tmpdir(), "shots-"));
    try {
      for (const file of ["desktop.png", "spare.png", "notes.txt"]) {
        writeFileSync(join(shots, file), "");
      }

      removeUnlisted(shots, [{ file: "desktop.png", caption: "Desktop" }]);

      expect(readdirSync(shots)).toEqual(["desktop.png"]);
    } finally {
      rmSync(shots, { recursive: true });
    }
  });
});
