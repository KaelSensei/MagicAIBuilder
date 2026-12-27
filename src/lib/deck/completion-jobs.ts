/**
 * Where a deck stands in each job of its bracket, for a completion (I-76 requirements 6.3 and 7.1):
 * the counts, the jobs still open and the ones a card moves.
 *
 * Deck building, pure. The engine counts with it while it picks, and the page again after the
 * player's own changes, so both always give the same figures. Not responsible for: which card fills
 * a job (`propose-completion.ts`), what a card does (`slot-roles.ts`) or the figures aimed at
 * (`role-targets.ts`).
 *
 * @module deck/completion-jobs
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import { facesOf } from "@/lib/deck-lab/card-faces";
import { landShapeOf } from "./land-shape";
import { playedDeckCards } from "./played-deck-cards";
import { roleGaps, type DeckRoles, type RoleGap } from "./role-targets";
import { slotRolesOf, type SlotRole, type SlotRoleMatch } from "./slot-roles";
import type { Deck, DeckCard } from "./types";

/** A job of the bracket and where the deck stands, lands set aside. */
export type JobGap = RoleGap & { readonly slot: SlotRole };

/** A job a proposed card does while the deck is short of it. */
export interface FilledRole extends SlotRoleMatch {
  /** Cards doing this job before this pick. */
  readonly from: number;
  readonly min: number;
  readonly max: number | null;
}

/** Where one job stands before and after the proposal (7.1). */
export interface RoleMeterEntry {
  readonly role: SlotRole;
  readonly before: number;
  readonly after: number;
  readonly min: number;
  readonly max: number | null;
}

/** The lands and the jobs of the cards a deck plays, command zone included. */
export function deckRolesOf(deck: Deck): DeckRoles {
  const played = playedDeckCards(deck);
  return {
    landCount: played
      .filter((card) => landShapeOf(card).kind === "land")
      .reduce((lands, { quantity }) => lands + quantity, 0),
    cards: played.map(rolesEntryOf),
  };
}

/** Every job of the bracket's targets, in the guide's order. */
export function jobGaps(
  roles: DeckRoles,
  bracket: BracketLevel
): readonly JobGap[] {
  return roleGaps(roles, bracket).filter(
    (gap): gap is JobGap => gap.slot !== "lands"
  );
}

/** The jobs under their minimum, in the order given. */
export const openJobs = (gaps: readonly JobGap[]): readonly JobGap[] =>
  gaps.filter(({ missing }) => missing > 0);

/** The jobs of a card among these gaps, each with the count it moves. */
export function fillsOf(
  jobs: readonly SlotRoleMatch[],
  gaps: readonly JobGap[]
): readonly FilledRole[] {
  return jobs.flatMap((match) => {
    const gap = gaps.find(({ slot }) => slot === match.role);
    return gap
      ? [{ ...match, from: gap.count, min: gap.min, max: gap.max }]
      : [];
  });
}

/** The role meter: each job of the bracket on both sides of a proposal. */
export function meterOf(
  before: DeckRoles,
  after: DeckRoles,
  bracket: BracketLevel
): readonly RoleMeterEntry[] {
  const counts = new Map(
    jobGaps(after, bracket).map(({ slot, count }) => [slot, count])
  );
  return jobGaps(before, bracket).map(({ slot, count, min, max }) => ({
    role: slot,
    before: count,
    after: counts.get(slot) ?? count,
    min,
    max,
  }));
}

/** The jobs of one deck row, by its copies. */
export function rolesEntryOf(row: DeckCard): DeckRoles["cards"][number] {
  return {
    roles: jobsOfRow(row).map(({ role }) => role),
    quantity: row.quantity,
  };
}

/**
 * The jobs of one deck row, each with the line that gives it. A row stores no keyword, so overload
 * (CR 702.96) is read from its text. Its faces or parts are read one by one, the same for a card
 * just added as for one read back from the server.
 */
export function jobsOfRow(row: DeckCard): readonly SlotRoleMatch[] {
  const { front, back } = facesOf(row);
  return slotRolesOf({
    type_line: row.typeLine,
    keywords: /^Overload\b/m.test(row.oracleText) ? ["Overload"] : [],
    card_faces: (back ? [front, back] : [front]).map((face) => ({
      type_line: face.typeLine,
      oracle_text: face.oracleText,
    })),
  });
}
