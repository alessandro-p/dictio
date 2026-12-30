/** An sRGB colour, each channel from 0 to 1. */
export type Colour = { rgb: [number, number, number]; alpha: number };

type Oklch = {
  lightness: number;
  chroma: number;
  hue: number;
  alpha: number;
};

/** Reads the one form theme tokens are written in: `oklch(L C H / A%)`. */
function parseOklch(value: string): Oklch {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)$/.exec(
    value,
  );
  if (!match) throw new Error(`Not an oklch() colour: ${value}`);
  const [, lightness, chroma, hue, percent = "100"] = match;
  return {
    lightness: Number(lightness),
    chroma: Number(chroma),
    hue: Number(hue),
    alpha: Number(percent) / 100,
  };
}

/** https://bottosson.github.io/posts/oklab/, clipped to sRGB. */
function toColour({ lightness, chroma, hue, alpha }: Oklch): Colour {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const gamma = (linear: number) => {
    const channel = Math.min(1, Math.max(0, linear));
    return channel <= 0.0031308
      ? 12.92 * channel
      : 1.055 * channel ** (1 / 2.4) - 0.055;
  };
  return {
    rgb: [
      gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    ],
    alpha,
  };
}

export function parseColour(value: string): Colour {
  return toColour(parseOklch(value));
}

/** CSS `color-mix(in oklch, base, other N%)`, for two opaque colours. */
export function mix(base: string, other: string, percent: number): Colour {
  const from = parseOklch(base);
  const to = parseOklch(other);
  const share = percent / 100;
  const between = (start: number, end: number) => start + (end - start) * share;
  // The shorter way around the colour wheel.
  const turn = ((to.hue - from.hue + 540) % 360) - 180;
  return toColour({
    lightness: between(from.lightness, to.lightness),
    chroma: between(from.chroma, to.chroma),
    hue: from.hue + turn * share,
    alpha: 1,
  });
}

/** What a see-through colour looks like on the colour behind it. */
export function paint(over: Colour, behind: Colour): Colour {
  const [r, g, b] = over.rgb;
  const [behindR, behindG, behindB] = behind.rgb;
  const blend = (top: number, bottom: number) =>
    top * over.alpha + bottom * (1 - over.alpha);
  return {
    rgb: [blend(r, behindR), blend(g, behindG), blend(b, behindB)],
    alpha: 1,
  };
}

function luminance({ rgb: [r, g, b] }: Colour) {
  const linear = (channel: number) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2.2's contrast ratio of a colour on an opaque one, from 1 to 21. */
export function contrast(colour: Colour, behind: Colour) {
  const first = luminance(paint(colour, behind));
  const second = luminance(behind);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
