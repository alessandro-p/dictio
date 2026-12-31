import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { buttonVariants } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { TINTS } from "@/lib/tints";
import { contrast, mix, paint, parseColour, type Colour } from "@/test/colour";

const TEXT = 4.5;
const CONTROL = 3;

const css = readFileSync("src/app/globals.css", "utf8");

/** The custom properties declared in the first block with this selector. */
function tokensIn(selector: string) {
  const block = css.split(`\n${selector} {`)[1]?.split("}")[0] ?? "";
  return new Map(
    [...block.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
}

const light = tokensIn(":root");
const THEMES = {
  light,
  dark: new Map([...light, ...tokensIn(".dark")]),
};
type Theme = keyof typeof THEMES;

/** Where text and controls sit. */
const PAGE = ["background", "card", "popover"];
/** Glossary cards. */
const TINT_SURFACES = TINTS.map((tint) => `tint-${tint}`);
/** Fills that carry secondary text of their own. */
const FILLS = ["muted", "secondary", "accent"];

function token(theme: Theme, name: string) {
  const value = THEMES[theme].get(name);
  if (!value) throw new Error(`No --${name} in the ${theme} theme`);
  return value;
}

/** A colour as a Tailwind class names it: `primary`, `input/30`, a mix. */
function colour(theme: Theme, name: string): Colour {
  const [, base, other, percent] =
    /^\[color-mix\(in_oklch,var\(--([\w-]+)\),var\(--([\w-]+)\)_(\d+)%\)\]$/.exec(
      name,
    ) ?? [];
  if (base && other) {
    return mix(token(theme, base), token(theme, other), Number(percent));
  }
  const [plain = "", alpha = "100"] = name.split("/");
  if (plain === "transparent") return { rgb: [0, 0, 0], alpha: 0 };
  const parsed = parseColour(token(theme, plain));
  return { ...parsed, alpha: (parsed.alpha * Number(alpha)) / 100 };
}

/** A label wrapped around a field, when the field inside has focus. */
const CHOICE_FOCUS = "has-[>[data-slot=field]]:has-[:focus-visible]";

/** An invalid control that has focus: the classes of both states apply too. */
const INVALID_FOCUS = "aria-invalid:focus-visible";

type State =
  | "hover"
  | "focus-visible"
  | "aria-invalid"
  | "data-checked"
  | typeof INVALID_FOCUS
  | typeof CHOICE_FOCUS;

/**
 * The colour a component's own classes give one part of it. In the dark theme
 * a plain `dark:` class beats a light one for the same state.
 */
function colourClass(
  className: string,
  part: "bg" | "text" | "border" | "ring" | "outline",
  theme: Theme,
  state?: State,
) {
  const classes = className.split(/\s+/);
  // Strongest first, as Tailwind orders them.
  const states =
    state === INVALID_FOCUS
      ? [state, "aria-invalid", "focus-visible"]
      : state
        ? [state]
        : [];
  const prefixes = [
    ...(theme === "dark"
      ? [...states.map((each) => `dark:${each}:`), "dark:"]
      : []),
    ...states.map((each) => `${each}:`),
    "",
  ];
  for (const prefix of prefixes) {
    const start = `${prefix}${part}-`;
    const name = classes
      .filter((candidate) => candidate.startsWith(start))
      .map((candidate) => candidate.slice(start.length))
      .findLast(
        (candidate) =>
          candidate === "transparent" ||
          candidate.startsWith("[color-mix(") ||
          light.has(candidate.split("/")[0]),
      );
    if (name) return name;
  }
  return undefined;
}

/** Fails with every pair below the ratio, rather than only the first. */
function expectContrast(
  minimum: number,
  pairs: { name: string; ratio: number }[],
) {
  expect(pairs).not.toEqual([]);
  expect(
    pairs
      .filter(({ ratio }) => ratio < minimum)
      .map(({ name, ratio }) => `${name}: ${ratio.toFixed(2)}`),
  ).toEqual([]);
}

function pairs(theme: Theme, names: string[], surfaces: string[]) {
  return names.flatMap((name) =>
    surfaces.map((surface) => ({
      name: `${name} on ${surface}`,
      ratio: contrast(colour(theme, name), colour(theme, surface)),
    })),
  );
}

describe.each(["light", "dark"] as const)("in the %s theme", (theme) => {
  test("text stands out from every surface and tint", () => {
    expectContrast(TEXT, [
      ...pairs(
        theme,
        ["foreground", "muted-foreground", "destructive"],
        [...PAGE, ...TINT_SURFACES],
      ),
      ...pairs(theme, ["foreground", "muted-foreground"], FILLS),
      // Links in body text. Glossary cards have none.
      ...pairs(theme, ["primary"], PAGE),
      // An alert's description.
      ...pairs(theme, ["destructive/90"], ["card"]),
      ...["card", "popover", "primary", "secondary", "accent"].flatMap((fill) =>
        pairs(theme, [`${fill}-foreground`], [fill]),
      ),
    ]);
  });

  test("text stands out from the see-through footer of a card or dialog", () => {
    expectContrast(
      TEXT,
      [...PAGE, ...TINT_SURFACES].flatMap((surface) => {
        const footer = paint(colour(theme, "muted/50"), colour(theme, surface));
        return ["foreground", "muted-foreground"].map((text) => ({
          name: `${text} on muted/50 on ${surface}`,
          ratio: contrast(colour(theme, text), footer),
        }));
      }),
    );
  });

  test.each([
    { variant: "default", surfaces: [...PAGE, ...TINT_SURFACES] },
    { variant: "outline", surfaces: [...PAGE, ...TINT_SURFACES] },
    { variant: "secondary", surfaces: [...PAGE, ...TINT_SURFACES] },
    { variant: "ghost", surfaces: [...PAGE, ...TINT_SURFACES] },
    // Glossary cards have neither: deleting a glossary is in its settings.
    { variant: "link", surfaces: PAGE },
    { variant: "destructive", surfaces: PAGE },
  ] as const)(
    "the text of a $variant button stands out, hovered or not",
    ({ variant, surfaces }) => {
      const className = buttonVariants({ variant });
      expectContrast(
        TEXT,
        ([undefined, "hover"] as const).flatMap((state) => {
          const text =
            colourClass(className, "text", theme, state) ?? "foreground";
          const fill =
            colourClass(className, "bg", theme, state) ?? "transparent";
          return surfaces.map((surface) => ({
            name: `${text} on ${fill} on ${surface}`,
            ratio: contrast(
              colour(theme, text),
              paint(colour(theme, fill), colour(theme, surface)),
            ),
          }));
        }),
      );
    },
  );

  test("the buttons of a dialog's see-through footer stand out", () => {
    const footer = paint(colour(theme, "muted/50"), colour(theme, "popover"));
    expectContrast(
      TEXT,
      (["default", "outline", "destructive"] as const).flatMap((variant) => {
        const className = buttonVariants({ variant });
        return ([undefined, "hover"] as const).map((state) => {
          const text =
            colourClass(className, "text", theme, state) ?? "foreground";
          const fill =
            colourClass(className, "bg", theme, state) ?? "transparent";
          return {
            name: `${text} on ${fill} on a dialog's footer`,
            ratio: contrast(
              colour(theme, text),
              paint(colour(theme, fill), footer),
            ),
          };
        });
      }),
    );
  });

  test("the focus ring of a default button stands out", () => {
    // The gap between them is tested in e2e/focus-ring.spec.ts.
    const ring = colourClass(
      buttonVariants(),
      "outline",
      theme,
      "focus-visible",
    );
    expectContrast(
      CONTROL,
      pairs(theme, [ring ?? "transparent"], [...PAGE, ...TINT_SURFACES]),
    );
  });

  test.each(["outline", "secondary", "ghost", "link", "destructive"] as const)(
    "the focus border and ring of a %s button stand out",
    (variant) => {
      const className = buttonVariants({ variant });
      const border = colourClass(className, "border", theme, "focus-visible");
      expect(border).not.toBe(colourClass(className, "border", theme));
      const ring = colourClass(className, "ring", theme, "focus-visible");
      const invalidRing = colourClass(className, "ring", theme, INVALID_FOCUS);
      expect(invalidRing).not.toBe(
        colourClass(className, "ring", theme, "aria-invalid"),
      );
      expectContrast(
        CONTROL,
        pairs(
          theme,
          [
            border ?? "transparent",
            ring ?? "transparent",
            invalidRing ?? "transparent",
          ],
          [...PAGE, ...TINT_SURFACES],
        ),
      );
    },
  );

  test.each([
    { field: "text field", element: <Input aria-label="Field" /> },
    { field: "text area", element: <Textarea aria-label="Field" /> },
    { field: "select", element: <NativeSelect aria-label="Field" /> },
  ])("a $field's border, focus ring and text stand out", ({ element }) => {
    render(element);
    const { className } = screen.getByLabelText("Field");

    expectContrast(
      CONTROL,
      (
        [undefined, "focus-visible", "aria-invalid", INVALID_FOCUS] as const
      ).flatMap((state) =>
        pairs(
          theme,
          [colourClass(className, "border", theme, state) ?? "transparent"],
          PAGE,
        ),
      ),
    );
    // Focus has to show on an invalid field too.
    expect(colourClass(className, "ring", theme, INVALID_FOCUS)).not.toBe(
      colourClass(className, "ring", theme, "aria-invalid"),
    );
    expectContrast(
      CONTROL,
      (["focus-visible", INVALID_FOCUS] as const).flatMap((state) =>
        pairs(
          theme,
          [colourClass(className, "ring", theme, state) ?? "transparent"],
          PAGE,
        ),
      ),
    );
    // Without a colour of its own, the text of an invalid field is red.
    const text = colourClass(className, "text", theme) ?? "destructive";
    expectContrast(
      TEXT,
      (
        [
          { text, state: undefined },
          { text, state: "hover" },
          { text: "muted-foreground", state: undefined }, // The placeholder.
        ] as const
      ).flatMap(({ text, state }) => {
        const fill =
          colourClass(className, "bg", theme, state) ?? "transparent";
        return PAGE.map((surface) => ({
          name: `${text} on ${fill} on ${surface}`,
          ratio: contrast(
            colour(theme, text),
            paint(colour(theme, fill), colour(theme, surface)),
          ),
        }));
      }),
    );
  });

  test("a radio button's border, focus ring and checked fill stand out", () => {
    render(
      <RadioGroup>
        <RadioGroupItem value="choice" aria-label="Choice" />
      </RadioGroup>,
    );
    const { className } = screen.getByRole("radio");

    expectContrast(
      CONTROL,
      pairs(
        theme,
        [
          colourClass(className, "border", theme),
          colourClass(className, "border", theme, "focus-visible"),
          colourClass(className, "ring", theme, "focus-visible"),
          colourClass(className, "bg", theme, "data-checked"),
        ].map((name) => name ?? "transparent"),
        PAGE,
      ),
    );
  });

  test("the focus border and ring of a choice card stand out", () => {
    render(
      <FieldLabel>
        <Field>Choice</Field>
      </FieldLabel>,
    );
    const className = screen.getByText("Choice").closest("label")?.className;

    expectContrast(
      CONTROL,
      pairs(
        theme,
        (["border", "ring"] as const).map(
          (part) =>
            colourClass(className ?? "", part, theme, CHOICE_FOCUS) ??
            "transparent",
        ),
        PAGE,
      ),
    );
  });

  test("the outline of a focused link stands out", () => {
    const outline = /@apply [^;]*\boutline-([\w/-]+)/.exec(css)?.[1];
    expectContrast(
      CONTROL,
      pairs(
        theme,
        [outline ?? "transparent"],
        [...PAGE, ...TINT_SURFACES, ...FILLS],
      ),
    );
  });
});
