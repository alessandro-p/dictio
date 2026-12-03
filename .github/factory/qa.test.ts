import { describe, expect, it } from "vitest";
import { renderQa, type QaOutput } from "./qa";

const output = (overrides: Partial<QaOutput>): QaOutput => ({
  summary: "Opened the home page at both sizes.",
  checks: [{ title: "Banner shows", passed: true, notes: "It does." }],
  screenshots: [],
  ...overrides,
});

const render = (qa: QaOutput, saved: string[] = []) =>
  renderQa(qa, (file) => saved.includes(file), "https://run");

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

  it("links the run's logs", () => {
    expect(render(output({}))).toContain("([logs](https://run))");
  });
});
