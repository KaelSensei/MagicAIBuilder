/**
 * Which surface names which card once the server has judged the deck (I-42 slice 2, requirements
 * 2.2 and 2.3): the server's verdict in the builder's legality panel, or what the browser found by
 * itself in the older deck alert.
 *
 * Deck building, pure. A card is named in one place only. The verdict owns every ban, since the
 * `isBanned` flag the browser stores is never trusted beside it (2.2), and every card it calls
 * illegal: what the browser also holds against that card travels with it, so nothing is lost. The
 * alert keeps the rest: the colour identity and commander rules problems of cards the verdict does
 * not name, and the browser's own ban list when no verdict will come. While one is on its way the
 * bans wait for it: named in the alert, they would leave it a second later and move the card list.
 *
 * Not responsible for: asking the server (`hooks/useDeckLegality`), or judging a card
 * (`legality.ts`).
 *
 * @module deck/legality-report
 */
import type {
  CommanderRuleId,
  CommanderRuleIssue,
} from "./commander-rules-check";
import type {
  CheckedDeckLegality,
  DeckLegalityVerdict,
  LegalityViolation,
} from "./legality";

/** Where the server's check of the open deck stands. */
export type DeckLegalityCheck =
  /** Nothing to ask: a guest deck lives in the browser only, and an empty deck has no card. */
  | { readonly status: "off" }
  /** No answer yet for the deck on screen; `previous` judged it before its last change. */
  | {
      readonly status: "checking";
      readonly previous: CheckedDeckLegality | null;
    }
  /** The check did not run. It says nothing about the deck. */
  | { readonly status: "failed" }
  | { readonly status: "checked"; readonly verdict: DeckLegalityVerdict };

/** What the browser finds by itself, from the rows it holds (`computeDeckStats`). */
export interface LocalDeckProblems {
  readonly bannedCards: readonly string[];
  readonly colorIdentityViolations: readonly string[];
  readonly commanderRuleIssues: readonly CommanderRuleIssue[];
}

/** A card the server's verdict names, with what the browser also holds against it. */
export interface ReportedCard {
  readonly violation: LegalityViolation;
  /** Its colours leave the commander's identity (CR 903.5c). */
  readonly outsideIdentity: boolean;
  /** The commander rules it breaks, each once. */
  readonly brokenRules: readonly CommanderRuleId[];
}

/** Every problem of the deck, split between the two surfaces. */
export interface DeckProblemReport {
  readonly illegalCards: readonly ReportedCard[];
  readonly alert: LocalDeckProblems;
}

/**
 * Splits the deck's problems between the server's verdict and the browser's alert.
 *
 * @param input.check - where the server's check stands
 * @param input.local - what the browser found by itself
 * @param input.heldNames - the names of the cards on screen that count for legality
 * @returns each card in one list only
 */
export function reportDeckProblems(input: {
  readonly check: DeckLegalityCheck;
  readonly local: LocalDeckProblems;
  readonly heldNames: ReadonlySet<string>;
}): DeckProblemReport {
  const { check, local, heldNames } = input;
  const violations = onePerCard(violationsToName(check, heldNames));
  const named = new Set(violations.map((violation) => violation.name));
  const offColour = new Set(local.colorIdentityViolations);
  const isUnnamed = (name: string): boolean => !named.has(name);
  return {
    illegalCards: violations.map((violation) => ({
      violation,
      outsideIdentity: offColour.has(violation.name),
      brokenRules: rulesBrokenBy(violation.name, local.commanderRuleIssues),
    })),
    alert: {
      bannedCards: namesBans(check) ? [] : local.bannedCards,
      colorIdentityViolations: local.colorIdentityViolations.filter(isUnnamed),
      commanderRuleIssues: local.commanderRuleIssues.filter((issue) =>
        isUnnamed(issue.cardName)
      ),
    },
  };
}

/** Whether the server names the deck's bans, now or once it answers. */
function namesBans(check: DeckLegalityCheck): boolean {
  switch (check.status) {
    case "off":
    case "failed":
      return false;
    case "checking":
      return true;
    case "checked":
      return check.verdict.kind === "checked";
    default: {
      const unreachable: never = check;
      return unreachable;
    }
  }
}

/**
 * The violations to show now. While a change is checked, the last verdict still holds for the
 * cards it named that the deck keeps: a card's status does not depend on the rest of the deck. Two
 * verdicts are the exception, as the change may have cured them (`isCuredByMoving`).
 */
function violationsToName(
  check: DeckLegalityCheck,
  heldNames: ReadonlySet<string>
): readonly LegalityViolation[] {
  switch (check.status) {
    case "off":
    case "failed":
      return [];
    case "checking":
      return (check.previous?.violations ?? []).filter(
        (violation) =>
          !isCuredByMoving(violation) && heldNames.has(violation.name)
      );
    case "checked":
      return check.verdict.kind === "checked" ? check.verdict.violations : [];
    default: {
      const unreachable: never = check;
      return unreachable;
    }
  }
}

/**
 * Whether a deck can keep the card and lose the violation: a restricted card whose second copy
 * left, or a card banned as commander that moved from the command zone to the deck list.
 */
function isCuredByMoving({ reason }: LegalityViolation): boolean {
  return reason === "restricted_over_limit" || reason === "banned_as_commander";
}

/**
 * One violation per card name, the first the server could prove. Two printings of a card can give
 * two: Scryfall may know one of them and not the other.
 */
function onePerCard(
  violations: readonly LegalityViolation[]
): readonly LegalityViolation[] {
  const byName = new Map<string, LegalityViolation>();
  for (const violation of violations) {
    const kept = byName.get(violation.name);
    if (!kept || kept.reason === "unverified") {
      byName.set(violation.name, violation);
    }
  }
  return [...byName.values()];
}

/** The commander rules `name` breaks, each once however many rows of it the deck holds. */
function rulesBrokenBy(
  name: string,
  issues: readonly CommanderRuleIssue[]
): readonly CommanderRuleId[] {
  const rules = issues
    .filter((issue) => issue.cardName === name)
    .map((issue) => issue.rule);
  return [...new Set(rules)];
}
