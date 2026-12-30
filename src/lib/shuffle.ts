/** The same items in a random order, every order being as likely. */
export function shuffle<Item>(items: readonly Item[]): Item[] {
  const left = [...items];
  const shuffled: Item[] = [];
  while (left.length > 0) {
    const at = Math.floor(Math.random() * left.length);
    shuffled.push(...left.splice(at, 1));
  }
  return shuffled;
}
