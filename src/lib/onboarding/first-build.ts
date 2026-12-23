/**
 * The first deck checklist: what a first deck still needs, read from facts (I-39 functional
 * requirements 5.1 to 5.3).
 *
 * Identity, pure. Every item is done or not from the deck, its legality check, its save or a hand
 * the playtest dealt, never from a press on the item. The rules are those the builder already
 * applies: the format's commander (`getFormatConfig`), its size (`deckSizeRuleInFormat`) and the
 * problems it shows above the cards (`reportDeckProblems`). It counts no lands and gives no other
 * advice (5.3).
 *
 * @module onboarding/first-build
 */
import { countDeckCards, deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import type { CompanionWarning } from "@/lib/deck/deck-warning";
import { getFormatConfig } from "@/lib/deck/formats";
import type {
  DeckLegalityCheck,
  DeckProblemReport,
} from "@/lib/deck/legality-report";
import type { Deck } from "@/lib/deck/types";
import {
  deckSizeStatus,
  type DeckSizeRule,
  type DeckSizeStatus,
} from "@/modules/format-rules";

/** What is known of the deck's legality: `unchecked` when the server could not be asked. */
export type DeckLegalityState = "clean" | "problems" | "checking" | "unchecked";

/** Where the deck is kept. */
export type DeckSaveState = "account" | "saving" | "browser";

/** One line of the checklist, with the fact it was read from. */
export type FirstBuildItem =
  | { readonly id: "commander"; readonly done: boolean }
  | {
      readonly id: "cards";
      readonly done: boolean;
      readonly count: number;
      readonly rule: DeckSizeRule;
      readonly size: DeckSizeStatus;
    }
  | {
      readonly id: "legality";
      readonly done: boolean;
      readonly state: DeckLegalityState;
    }
  | { readonly id: "hand"; readonly done: boolean }
  | {
      readonly id: "saved";
      readonly done: boolean;
      readonly state: DeckSaveState;
    };

/** The facts the checklist reads. */
export interface FirstBuildFacts {
  readonly deck: Pick<Deck, "format" | "commander" | "partner" | "cards">;
  readonly legality: DeckLegalityState;
  /** Whether the playtest dealt a hand from this deck. */
  readonly handDrawn: boolean;
  readonly save: DeckSaveState;
}

/**
 * The checklist of a deck, in the order a deck is built.
 *
 * @param facts - the deck and what is known of it now
 * @returns the items; the commander's only in a format that has one (CR 903.3)
 */
export function firstBuildItems(
  facts: FirstBuildFacts
): readonly FirstBuildItem[] {
  const { deck, legality, handDrawn, save } = facts;
  const count = countDeckCards(deck);
  const rule = deckSizeRuleInFormat(deck);
  const size = deckSizeStatus(count, rule);
  const commander: readonly FirstBuildItem[] = getFormatConfig(deck.format)
    .hasCommander
    ? [{ id: "commander", done: deck.commander !== null }]
    : [];
  return [
    ...commander,
    { id: "cards", done: size === "legal", count, rule, size },
    { id: "legality", done: legality === "clean", state: legality },
    { id: "hand", done: handDrawn },
    { id: "saved", done: save === "account", state: save },
  ];
}

/** Whether the app is settling the item by itself: the player can only wait. */
function isUnderWay(item: FirstBuildItem): boolean {
  switch (item.id) {
    case "legality":
      return item.state === "checking";
    case "saved":
      return item.state === "saving";
    case "commander":
    case "cards":
    case "hand":
      return false;
    default: {
      const unreachable: never = item;
      return unreachable;
    }
  }
}

/**
 * What the player can do next.
 *
 * @param items - the checklist, in its order
 * @returns the first item left to the player, else the first the app is settling, or `null` once
 *   everything is done
 */
export function nextToDo(
  items: readonly FirstBuildItem[]
): FirstBuildItem | null {
  const left = items.filter((item) => !item.done);
  return left.find((item) => !isUnderWay(item)) ?? left[0] ?? null;
}

/** What the builder knows of the deck's legality, as it shows it above the card list. */
export interface KnownLegality {
  /** Where the server's check stands; `off` for a guest deck, judged by the browser. */
  readonly check: DeckLegalityCheck;
  /** The problems of the verdict and of the alert. */
  readonly report: DeckProblemReport;
  /** What breaks the companion's rule (CR 702.139a), as its own row says it. */
  readonly companion: readonly CompanionWarning[];
}

/**
 * Sums up what is known of the deck's legality.
 *
 * @param known - what the surfaces above the card list show
 * @returns `problems` as soon as one is known, even while a later change is being checked
 */
export function deckLegalityState({
  check,
  report: { illegalCards, alert },
  companion,
}: KnownLegality): DeckLegalityState {
  const hasProblems =
    illegalCards.length > 0 ||
    alert.bannedCards.length > 0 ||
    alert.colorIdentityViolations.length > 0 ||
    alert.commanderRuleIssues.length > 0 ||
    companion.length > 0;
  if (hasProblems) return "problems";
  switch (check.status) {
    case "off":
    case "checked":
      return "clean";
    case "checking":
      return "checking";
    case "failed":
      return "unchecked";
    default: {
      const unreachable: never = check;
      return unreachable;
    }
  }
}
