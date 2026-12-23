import axe from "axe-core";
import { expect } from "vitest";

/** Fails with axe's own explanation of each accessibility violation. */
export async function expectNoAxeViolations() {
  const { violations } = await axe.run(document.body, {
    // jsdom has no layout or painting, so axe can't measure contrast in it.
    rules: { "color-contrast": { enabled: false } },
  });
  expect(
    violations.map(({ id, help, nodes }) => ({
      id,
      help,
      nodes: nodes.map((node) => node.html),
    })),
  ).toEqual([]);
}
