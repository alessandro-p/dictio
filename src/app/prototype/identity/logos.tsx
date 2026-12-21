// PROTOTYPE (throwaway): logo candidates for the Playful direction, drawn as
// shapes rather than type so they hold up at favicon size.

const VIOLET = "oklch(0.56 0.23 293)";
const WHITE = "oklch(0.99 0 0)";
const CORAL = "oklch(0.75 0.16 30)";
const AMBER = "oklch(0.84 0.14 80)";
const GREEN = "oklch(0.78 0.14 150)";

type Mark = (props: { size: number }) => React.ReactNode;

export type Logo = { key: string; name: string; idea: string; Mark: Mark };

function Tile({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="18" fill={VIOLET} />
      {children}
    </svg>
  );
}

export const LOGOS: Logo[] = [
  {
    key: "1",
    name: "Two bubbles",
    idea: "Two languages talking: a term and its translation.",
    Mark: ({ size }) => (
      <Tile size={size}>
        <path
          d="M16 12h16a7 7 0 0 1 7 7v8a7 7 0 0 1-7 7H22l-7 6v-6.4A7 7 0 0 1 9 27v-8a7 7 0 0 1 7-7z"
          fill={WHITE}
        />
        <path
          d="M32 28h16a7 7 0 0 1 7 7v8a7 7 0 0 1-6 6.9V56l-7-6H32a7 7 0 0 1-7-7v-8a7 7 0 0 1 7-7z"
          fill={CORAL}
          stroke={VIOLET}
          strokeWidth="3"
        />
      </Tile>
    ),
  },
  {
    key: "2",
    name: "Card fan",
    idea: "Flashcards, in the glossary colours: collect and train.",
    Mark: ({ size }) => (
      <Tile size={size}>
        <rect
          x="20"
          y="14"
          width="24"
          height="32"
          rx="5"
          fill={CORAL}
          transform="rotate(-18 32 56)"
        />
        <rect
          x="20"
          y="14"
          width="24"
          height="32"
          rx="5"
          fill={GREEN}
          transform="rotate(18 32 56)"
        />
        <rect
          x="20"
          y="14"
          width="24"
          height="32"
          rx="5"
          fill={WHITE}
          stroke={VIOLET}
          strokeWidth="2.5"
        />
        <rect x="25" y="21" width="14" height="4.5" rx="2.25" fill={VIOLET} />
        <rect
          x="25"
          y="29"
          width="9"
          height="3.5"
          rx="1.75"
          fill={VIOLET}
          opacity="0.45"
        />
      </Tile>
    ),
  },
  {
    key: "3",
    name: "Talking d",
    idea: "A geometric d whose bowl is a speech bubble: monogram and voice.",
    Mark: ({ size }) => (
      <Tile size={size}>
        <rect x="38" y="10" width="9" height="42" rx="4.5" fill={WHITE} />
        <circle
          cx="30"
          cy="37"
          r="10.5"
          fill="none"
          stroke={WHITE}
          strokeWidth="9"
        />
        <path d="M19 43 11 55l14-5z" fill={WHITE} />
        <circle cx="30" cy="37" r="3.5" fill={AMBER} />
      </Tile>
    ),
  },
  {
    key: "4",
    name: "Round trip",
    idea: "Term to translation and back again: the training loop.",
    Mark: ({ size }) => (
      <Tile size={size}>
        <g
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 29a14 14 0 0 1 28 0M40 24l6 6 6-6" stroke={WHITE} />
          <path d="M46 35a14 14 0 0 1-28 0M24 40l-6-6-6 6" stroke={CORAL} />
        </g>
      </Tile>
    ),
  },
  {
    key: "5",
    name: "Bookmark spark",
    idea: "A word you've kept, and the spark of learning it.",
    Mark: ({ size }) => (
      <Tile size={size}>
        <path
          d="M21 10h22a4 4 0 0 1 4 4v40l-15-9.5L17 54V14a4 4 0 0 1 4-4z"
          fill={WHITE}
        />
        <path
          d="M32 16c1 7 3 9 10 10-7 1-9 3-10 10-1-7-3-9-10-10 7-1 9-3 10-10z"
          fill={VIOLET}
        />
        <circle cx="40" cy="38" r="2.5" fill={CORAL} />
      </Tile>
    ),
  },
];
