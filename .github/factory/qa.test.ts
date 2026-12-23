import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { removeUnlisted, renderQa, type QaOutput } from "./qa";

const output = (overrides: Partial<QaOutput>): QaOutput => ({
  summary: "Opened the home page at both sizes.",
  checks: [{ title: "Banner shows", passed: true, notes: "It does." }],
  screenshots: [],
  ...overrides,
});

const render = (qa: QaOutput, saved: string[] = []) =>
  renderQa(qa, (file) => saved.includes(file), "https://run", "abc123");

describe("renderQa", () => {
  it("passes when every check passed", () => {
    expect(render(output({}))).toMatch(/^## QA: PASS\n/);
  });

  it("fails when one check failed, and says which", () => {
    const body = render(
      output({
        checks: [
          { title: "Banner shows", passed: true, notes: "It does." },
          { title: "Banner dismisses", passed: false, notes: "It stays." },
        ],
      }),
    );

    expect(body).toMatch(/^## QA: FAIL\n/);
    expect(body).toContain("### Pass: Banner shows\n\nIt does.");
    expect(body).toContain("### Fail: Banner dismisses\n\nIt stays.");
  });

  it("links each saved screenshot under shots/, the path gh attaches", () => {
    const body = render(
      output({
        screenshots: [{ file: "desktop.png", caption: "Desktop [1280]" }],
      }),
      ["desktop.png"],
    );

    expect(body).toContain(
      "## Screenshots\n\n**Desktop [1280]**\n\n![Desktop 1280](shots/desktop.png)",
    );
  });

  it("names screenshots that were never saved instead of linking them", () => {
    const body = render(
      output({ screenshots: [{ file: "gone.png", caption: "Gone" }] }),
    );

    expect(body).not.toContain("## Screenshots");
    expect(body).not.toContain("shots/gone.png");
    expect(body).toContain("never saved: `gone.png`.");
  });

  it("names the commit it tested", () => {
    expect(render(output({}))).toContain("the build of abc123");
  });

  it("links the run's logs", () => {
    expect(render(output({}))).toContain("([logs](https://run))");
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
