/**
 * Proposes owned cards for the jobs a Commander deck still lacks (I-76 slice 5, first part;
 * decided as D-88: fixed rules, no model).
 *
 * Deck building, pure: the same deck and pool always give the same proposal, whatever the pool's
 * order. It proposes and changes nothing. Lands come first: their slots are kept, not filled, since
 * which basics to add belongs to the mana base (I-58). Then each job is brought to its minimum, the
 * largest relative shortfall first.
 *
 * Left for later, with their own data: plan and flex slots (I-65's route roles), and the plan fit
 * and the price in the ranking. Two-card combos are `completion-combo-guard.ts`. A slot no rule can
 * fill stays open.
 *
 * @module deck/propose-completion
 */
import type { OwnedPoolAvailability } from "@/lib/collection/owned-pool";
import type { BracketLevel } from "@/lib/constants/brackets";
import { facesOf } from "@/lib/deck-lab/card-faces";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import { averageManaValue } from "./average-mana-value";
import { countDeckCards } from "./deck-size";
import { getFormatConfig } from "./formats";
import { landShapeOf } from "./land-shape";
import { isLegalCandidate } from "./legal-candidate";
import { landFormulaOf } from "./land-formula-of";
import type { LandCountTarget } from "./mana-base-tables";
import { playedDeckCards } from "./played-deck-cards";
import { AVERAGE_MANA_VALUE, roleGaps, type RoleGap } from "./role-targets";
import { slotRolesOf, type SlotRole, type SlotRoleMatch } from "./slot-roles";
import type { PipColor } from "./mana-alignment";
import { castableCosts } from "./cost-demand";
import {
  sourceTargetsByColour,
  type ColourSourceTarget,
  type SpellCost,
} from "./source-targets";
import { makeDeckCard } from "./store-card-faces";
import type { Deck, DeckCard } from "./types";

/** Bump when the order of picks changes, so a stored proposal names the rule it used (5.4). */
export const COMPLETION_RULE_VERSION = 3;

/** One card of the pool, with its data from Scryfall. */
export interface CompletionCandidate {
  readonly card: ScryfallCard;
  readonly availability: OwnedPoolAvailability;
}

/** A job a proposed card does while the deck is short of it. */
export interface FilledRole extends SlotRoleMatch {
  /** Cards doing this job before this pick. */
  readonly from: number;
  readonly min: number;
  readonly max: number | null;
}

/** One proposed card and why. */
export interface CompletionLine extends CompletionCandidate {
  readonly fills: readonly FilledRole[];
}

/** A job still under its minimum, and what ran out: cards that do it, or open slots. */
export interface RoleShortfall {
  readonly role: SlotRole;
  readonly missing: number;
  readonly because: "noCandidate" | "noSlot";
}

/** Where one job stands before and after the proposal (7.1). */
export interface RoleMeterEntry {
  readonly role: SlotRole;
  readonly before: number;
  readonly after: number;
  readonly min: number;
  readonly max: number | null;
}

/** What finishes the deck, in the order it was picked. */
export interface CompletionProposal {
  /** Cards the deck lacks to reach its size, before the proposal. */
  readonly openSlots: number;
  /** How many of them are kept for lands. */
  readonly landSlots: number;
  readonly lines: readonly CompletionLine[];
  /** Slots neither kept for lands nor filled: the player's own choices. */
  readonly slotsLeft: number;
  readonly shortfalls: readonly RoleShortfall[];
  /** Every job of the bracket's targets, lands aside, in the guide's order. */
  readonly meter: readonly RoleMeterEntry[];
  /** Karsten's land count (I-58 slice 1) for the deck with the proposed cards, as the Mana base
   * check reads it (6.2). Information only: no slot count reads it. Null outside Commander. */
  readonly landFormula: LandCountTarget | null;
}

/** What a proposal is made from. */
export interface CompletionInput {
  /** A Commander deck with its commander; without one, nothing is proposed. */
  readonly deck: Deck;
  readonly bracket: BracketLevel;
  readonly pool: readonly CompletionCandidate[];
}

/** A nonland candidate with at least one job. */
interface RankedCandidate extends CompletionCandidate {
  readonly roles: readonly SlotRoleMatch[];
}

/** A gap in a job, lands set aside. */
type JobGap = RoleGap & { readonly slot: SlotRole };

const AVAILABILITY_RANK: Readonly<Record<OwnedPoolAvailability, number>> = {
  considering: 0,
  ownedMayBeInAnotherDeck: 1,
};

/**
 * Proposes cards for a deck's missing jobs.
 *
 * @returns the proposal; a full deck gets no line
 */
export function proposeCompletion({
  deck,
  bracket,
  pool,
}: CompletionInput): CompletionProposal {
  const openSlots = Math.max(
    0,
    getFormatConfig("commander").deckSize - countDeckCards(deck)
  );
  const landSlots = Math.min(openSlots, missingLands(deck, bracket));
  const lines: CompletionLine[] = [];
  const withoutCandidate = new Set<SlotRole>();
  let left = rankable(pool, deck);
  let projected = deck;

  while (lines.length < openSlots - landSlots) {
    const gaps = openJobs(projected, bracket);
    const gap = widestGap(gaps, withoutCandidate);
    if (gap === undefined) break;
    const pick = bestCandidate(left, { deck: projected, bracket, gaps, gap });
    if (pick === undefined) {
      // Adding cards only tightens the rules, so a job with no candidate now never gets one.
      withoutCandidate.add(gap.slot);
      continue;
    }
    lines.push(lineOf(pick, gaps));
    left = left.filter((candidate) => candidate !== pick);
    projected = withCard(projected, pick.card);
  }

  return {
    openSlots,
    landSlots,
    lines,
    slotsLeft: openSlots - landSlots - lines.length,
    shortfalls: openJobs(projected, bracket).map(({ slot, missing }) => ({
      role: slot,
      missing,
      because: withoutCandidate.has(slot) ? "noCandidate" : "noSlot",
    })),
    meter: meterOf(deck, projected, bracket),
    landFormula: landFormulaOf(projected),
  };
}

/**
 * The nonland candidates with a job. A reversible printing has no type line of its own
 * (https://scryfall.com/docs/api/layouts, read 2026-12-14), which the deck's rules need: it is
 * skipped.
 */
function rankable(
  pool: readonly CompletionCandidate[],
  deck: Deck
): readonly RankedCandidate[] {
  return pool
    .filter(({ card }) => Boolean(card.type_line))
    .map((candidate) => ({
      ...candidate,
      roles: slotRolesOf(candidate.card).filter((match) =>
        worksIn(match, deck)
      ),
    }))
    .filter(
      ({ card, roles }) =>
        roles.length > 0 && landShapeOf(makeDeckCard(card)).kind !== "land"
    );
}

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
 */
function worksIn({ line }: SlotRoleMatch, deck: Deck): boolean {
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

function gapsOf(deck: Deck, bracket: BracketLevel): readonly RoleGap[] {
  const played = playedDeckCards(deck);
  return roleGaps(
    {
      landCount: played
        .filter((card) => landShapeOf(card).kind === "land")
        .reduce((lands, { quantity }) => lands + quantity, 0),
      cards: played.map((card) => ({
        roles: rolesOfRow(card),
        quantity: card.quantity,
      })),
    },
    bracket
  );
}

function meterOf(
  deck: Deck,
  projected: Deck,
  bracket: BracketLevel
): readonly RoleMeterEntry[] {
  const after = new Map(
    gapsOf(projected, bracket).map(({ slot, count }) => [slot, count])
  );
  return gapsOf(deck, bracket).flatMap(({ slot, count, min, max }) =>
    slot === "lands"
      ? []
      : [
          {
            role: slot,
            before: count,
            after: after.get(slot) ?? count,
            min,
            max,
          },
        ]
  );
}

function missingLands(deck: Deck, bracket: BracketLevel): number {
  return (
    gapsOf(deck, bracket).find(({ slot }) => slot === "lands")?.missing ?? 0
  );
}

/** The jobs under their minimum, in the guide's order. */
function openJobs(deck: Deck, bracket: BracketLevel): readonly JobGap[] {
  return gapsOf(deck, bracket).filter(
    (gap): gap is JobGap => gap.slot !== "lands" && gap.missing > 0
  );
}

/**
 * A deck row stores no keyword, so overload (CR 702.96) is read from its text. Its faces or parts
 * are read one by one, the same for a card just added as for one read back from the server.
 */
function rolesOfRow(row: DeckCard): readonly SlotRole[] {
  const { front, back } = facesOf(row);
  return slotRolesOf({
    type_line: row.typeLine,
    keywords: /^Overload\b/m.test(row.oracleText) ? ["Overload"] : [],
    card_faces: (back ? [front, back] : [front]).map((face) => ({
      type_line: face.typeLine,
      oracle_text: face.oracleText,
    })),
  }).map(({ role }) => role);
}

/** The job furthest from its minimum in proportion; the guide's order settles equal shares. */
function widestGap(
  gaps: readonly JobGap[],
  excluded: ReadonlySet<SlotRole>
): JobGap | undefined {
  return gaps
    .filter(({ slot }) => !excluded.has(slot))
    .toSorted((a, b) => b.missing / b.min - a.missing / a.min)[0];
}

/** Where the proposal stands when a slot is filled. */
interface PickContext {
  readonly deck: Deck;
  readonly bracket: BracketLevel;
  readonly gaps: readonly JobGap[];
  readonly gap: JobGap;
}

/**
 * The best legal card for a job (5.2): availability, missing jobs done, curve, colour demand,
 * then name and ID.
 */
function bestCandidate(
  candidates: readonly RankedCandidate[],
  { deck, bracket, gaps, gap }: PickContext
): RankedCandidate | undefined {
  const missing = new Set(gaps.map(({ slot }) => slot));
  // The deck's own targets once per pick; each candidate is then read alone against them.
  const targets = deckSourceTargets(deck);
  return candidates
    .filter(({ roles }) => roles.some(({ role }) => role === gap.slot))
    .map((candidate) => {
      const row = makeDeckCard(candidate.card);
      return {
        candidate,
        availability: AVAILABILITY_RANK[candidate.availability],
        jobs: candidate.roles.filter(({ role }) => missing.has(role)).length,
        curve: curveDistance(withCard(deck, candidate.card, row), bracket),
        raises: Number(raisesASourceTarget(row, targets)),
      };
    })
    .toSorted(
      (a, b) =>
        a.availability - b.availability ||
        b.jobs - a.jobs ||
        a.curve - b.curve ||
        a.raises - b.raises ||
        compareCodeUnits(a.candidate.card.name, b.candidate.card.name) ||
        compareCodeUnits(a.candidate.card.id, b.candidate.card.id)
    )
    .find(({ candidate }) => isLegalCandidate(candidate.card, deck, bracket))
    ?.candidate;
}

/** How far the deck's average mana value is from the bracket's range; 0 inside it. */
function curveDistance(deck: Deck, bracket: BracketLevel): number {
  const average = averageManaValue(deck.cards);
  const { min, max } = AVERAGE_MANA_VALUE[bracket];
  return Math.max(0, min - average, average - max);
}

/**
 * I-58's source target of each colour the deck's played cards, commander included, ask for. These
 * are the wizard's targets (`source-targets.ts`), which read an X as 0; the Mana base check's
 * (`colour-source-targets.ts`) leave such a cost out, so the two can differ on an X spell.
 */
function deckSourceTargets(
  deck: Deck
): ReadonlyMap<PipColor, ColourSourceTarget> {
  return sourceTargetsByColour(playedDeckCards(deck).flatMap(castableSpells));
}

/**
 * One spell per half a player can cast: a split or adventure card's halves are cast apart, so
 * each is its own spell, as the Mana base check reads them (`castableCosts`).
 */
function castableSpells({
  name,
  manaCost,
}: Pick<DeckCard, "name" | "manaCost">): readonly SpellCost[] {
  return castableCosts(manaCost).map((half) => ({ name, manaCost: half }));
}

/**
 * True when the card would need more sources of some colour than the deck already does. A colour
 * is set by its most demanding spell, so the card alone, against the deck's targets, decides it.
 * A colour the deck asked for nothing of counts as raised.
 */
function raisesASourceTarget(
  card: Pick<DeckCard, "name" | "manaCost">,
  targets: ReadonlyMap<PipColor, ColourSourceTarget>
): boolean {
  return [...sourceTargetsByColour(castableSpells(card))].some(
    ([colour, { sources }]) => sources > (targets.get(colour)?.sources ?? 0)
  );
}

/** The deck with the card added, as its row would be stored (`row` when already built). */
function withCard(
  deck: Deck,
  card: ScryfallCard,
  row: DeckCard = makeDeckCard(card)
): Deck {
  const added = { ...row, isGameChanger: card.game_changer === true };
  return { ...deck, cards: [...deck.cards, added] };
}

function lineOf(
  { card, availability, roles }: RankedCandidate,
  gaps: readonly JobGap[]
): CompletionLine {
  return {
    card,
    availability,
    fills: roles.flatMap((match) => {
      const gap = gaps.find(({ slot }) => slot === match.role);
      return gap
        ? [{ ...match, from: gap.count, min: gap.min, max: gap.max }]
        : [];
    }),
  };
}
