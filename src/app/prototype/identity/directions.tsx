// PROTOTYPE (throwaway): three visual directions for dictio. Tokens live in
// identity.css; this file holds what tokens can't: icons, wordmarks, and
// per-glossary colour.

import type { Brand } from "./brand";

type Icon = (props: { size: number }) => React.ReactNode;

export type Direction = {
  key: string;
  name: string;
  summary: string;
  type: string;
  Icon: Icon;
  brand: Brand;
};

const IconA: Icon = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <rect width="64" height="64" rx="14" fill="oklch(0.205 0 0)" />
    <text
      x="32"
      y="46"
      textAnchor="middle"
      fontSize="42"
      fontWeight="600"
      fill="oklch(0.985 0 0)"
      style={{ fontFamily: "var(--font-geist-sans)" }}
    >
      d
    </text>
  </svg>
);

const IconB: Icon = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <rect width="64" height="64" rx="12" fill="oklch(0.975 0.012 85)" />
    <rect
      x="0.5"
      y="0.5"
      width="63"
      height="63"
      rx="11.5"
      fill="none"
      stroke="oklch(0.88 0.022 85)"
    />
    <text
      x="28"
      y="49"
      textAnchor="middle"
      fontSize="48"
      fontWeight="600"
      fill="oklch(0.42 0.13 262)"
      style={{ fontFamily: "var(--font-fraunces)" }}
    >
      d
    </text>
    <path d="M44 0h10v24l-5-4-5 4z" fill="oklch(0.58 0.18 27)" />
  </svg>
);

const IconC: Icon = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
    <rect width="64" height="64" rx="18" fill="oklch(0.56 0.23 293)" />
    <path
      d="M20 13h24a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H28l-9 8v-8.4A8 8 0 0 1 12 35V21a8 8 0 0 1 8-8z"
      fill="oklch(0.99 0 0)"
    />
    <text
      x="32"
      y="40"
      textAnchor="middle"
      fontSize="30"
      fontWeight="800"
      fill="oklch(0.56 0.23 293)"
      style={{ fontFamily: "var(--font-nunito)" }}
    >
      d
    </text>
  </svg>
);

const HUES = [25, 145, 230, 293, 70, 340];

function hueOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length] ?? 293;
}

export const DIRECTIONS: Direction[] = [
  {
    key: "A",
    name: "Quiet",
    summary:
      "shadcn's neutral defaults. Greys only, Geist, Lucide at its default 2px stroke, 10px radius. The baseline.",
    type: "Geist for everything",
    Icon: IconA,
    brand: {},
  },
  {
    key: "B",
    name: "Notebook",
    summary:
      "Warm paper, ink blue, a red bookmark ribbon as the one accent. Serif headings, thin 1.5px strokes, small 6px radius.",
    type: "Fraunces headings, Source Sans 3 body",
    Icon: IconB,
    brand: {
      wordmark: (
        <>
          dictio<span style={{ color: "var(--ribbon)" }}>.</span>
        </>
      ),
    },
  },
  {
    key: "C",
    name: "Playful",
    summary:
      "Saturated violet, a fixed set of colours tinting each glossary, rounded type, bold 2.5px strokes, big 16px radius.",
    type: "Nunito, extra-bold headings",
    Icon: IconC,
    brand: {
      wordmark: (
        <span className="flex items-center gap-2">
          <IconC size={30} />
          dictio
        </span>
      ),
      glossaryStyle: (id) => {
        const h = hueOf(id);
        return {
          background: `oklch(var(--tint-l) var(--tint-c) ${h})`,
          borderColor: `oklch(0.7 0.12 ${h} / 0.45)`,
        };
      },
    },
  },
];
