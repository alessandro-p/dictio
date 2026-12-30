import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { expectNoAxeViolations } from "@/test/axe";

import NotFound from "./not-found";

test("a page that doesn't exist says so, and leads home", async () => {
  render(<NotFound />);

  expect(
    screen.getByRole("heading", { level: 1, name: "This page isn't here" }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "Go to your glossaries" })
      .getAttribute("href"),
  ).toBe("/");
  await expectNoAxeViolations();
});
