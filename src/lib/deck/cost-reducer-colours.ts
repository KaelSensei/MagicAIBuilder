/**
 * Whether a card's job is of any use in a deck: a cost reducer for colours the deck cannot play
 * does nothing there (I-76 slice 5).
 *
 * Deck building, pure. Not responsible for: finding the jobs (`slot-roles.ts`) or the legality of
 * the card (`legal-candidate.ts`).
 *
 * @module deck/cost-reducer-colours
 */
import type { SlotRoleMatch } from "./slot-roles";
import type { Deck } from "./types";

const COLOR_WORDS: ReadonlyMap<string, string> = new Map([
  ["white", "W"],
  ["blue", "U"],
  ["black", "B"],
  ["red", "R"],
  ["green", "G"],
]);

/**
 * False for a cost reducer that names only colours the deck cannot play: Jet Medallion is
 * colourless, so it is legal in a blue deck (CR 903.4), where it reduces nothing.
 *
 * @param match - a job and the Oracle line that gives it
 * @param deck - the deck, whose commanders set the colours it can play
 * @returns true for every job that is not a cost reducer
 */
export function worksIn(
  { line }: Pick<SlotRoleMatch, "line">,
  deck: Pick<Deck, "commander" | "partner">
): boolean {
  if (!/\bspells?\b.*\bcosts?\b.*\bless\b/i.test(line)) return true;
  const named = [...COLOR_WORDS].filter(([word]) =>
    new RegExp(String.raw`\b${word}\b`, "i").test(line)
  );
  const identity = new Set([
    ...(deck.commander?.colorIdentity ?? []),
    ...(deck.partner?.colorIdentity ?? []),
  ]);
  return named.length === 0 || named.some(([, color]) => identity.has(color));
}
