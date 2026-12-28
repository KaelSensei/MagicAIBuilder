/**
 * How many copies a deck needs when it has builds (I-55 8.1 and 8.2).
 *
 * Deck building, pure. One list of a deck is assembled at a time, so the deck needs the most copies
 * any one of them needs: a card in two builds is one physical card. A build marked "assembled
 * separately" is a second deck on the table, and its copies add to that.
 *
 * It imports nothing, so that the browser's code that only names the acquisition plan or the
 * commitment index does not load the builds with it. Not responsible for: which rows of a list count
 * (the plan and the index each have their rule), nor for the copies the player owns.
 *
 * @module deck/builds/copies-needed
 */

/** The copies one build needs, by what is counted: a printing, or a zone. */
export interface CountedList {
  readonly id: string;
  readonly name: string;
  readonly assembledSeparately: boolean;
  readonly copies: ReadonlyMap<string, number>;
}

/** A build that makes its deck need more copies than the main build does, and its own copies. */
export type BuildShare = Omit<CountedList, "copies"> & {
  readonly quantity: number;
};

/** The copies a deck needs, and the builds that are the reason; none when the main build is. */
export interface CopiesNeeded {
  readonly quantity: number;
  readonly builds: readonly BuildShare[];
}

/**
 * The most copies the main build or a build needs, plus those of each build assembled separately.
 *
 * @param main - the main build's copies
 * @param builds - in the player's order, which the reasons keep
 * @returns what the deck needs at least one copy of: the main build's first, then the builds' own
 */
export function copiesNeeded(
  main: ReadonlyMap<string, number>,
  builds: readonly CountedList[]
): ReadonlyMap<string, CopiesNeeded> {
  const counted = new Set(
    [main, ...builds.map(({ copies }) => copies)].flatMap((copies) => [
      ...copies.keys(),
    ])
  );
  const needed = new Map<string, CopiesNeeded>();
  for (const key of counted) {
    const inMain = main.get(key) ?? 0;
    const shares = builds.map(({ copies, ...build }): BuildShare => ({
      ...build,
      quantity: copies.get(key) ?? 0,
    }));
    const together = shares.flatMap(({ assembledSeparately, quantity }) =>
      assembledSeparately ? [] : [quantity]
    );
    const most = Math.max(inMain, ...together);
    const reasons = shares.filter(({ assembledSeparately, quantity }) =>
      assembledSeparately
        ? quantity > 0
        : quantity > inMain && quantity === most
    );
    const quantity = reasons.reduce(
      (sum, share) => (share.assembledSeparately ? sum + share.quantity : sum),
      most
    );
    if (quantity > 0) needed.set(key, { quantity, builds: reasons });
  }
  return needed;
}
