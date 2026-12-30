/** The colours a glossary can have, in the order they are first handed out. */
export const TINTS = [
  "coral",
  "green",
  "blue",
  "violet",
  "amber",
  "pink",
] as const;

export type Tint = (typeof TINTS)[number];

/** The tint the fewest of these use, the first one winning a tie. */
export function leastUsedTint(used: readonly Tint[]): Tint {
  const uses = (tint: Tint) => used.filter((each) => each === tint).length;
  return TINTS.reduce((least, tint) =>
    uses(tint) < uses(least) ? tint : least,
  );
}
