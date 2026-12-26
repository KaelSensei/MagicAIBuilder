// The official bracket rules as the copilot is told them, read from the same
// table the bracket estimate uses so the two cannot disagree.
import {
  BRACKET_DEFINITIONS,
  PERMANENT_FAST_MANA,
  type BracketDefinition,
  type BracketLevel,
} from "@/lib/constants/brackets";

/**
 * One official rule of a bracket, without words: the copilot reads it in
 * English (`ruleLine`), the player in the site's language (`DeckWizardPlan`).
 */
export type BracketRule =
  | { readonly kind: "noGameChangers" }
  | { readonly kind: "anyGameChangers" }
  | {
      readonly kind: "someGameChangers";
      readonly max: number;
      /** Most of them that may be Permanent Fast Mana. */
      readonly fastMana: number;
      /** The cards that count as Permanent Fast Mana, in English. */
      readonly fastManaCards: string;
    }
  | { readonly kind: "noTwoCardCombos" }
  | { readonly kind: "noMassLandDenial" }
  | { readonly kind: "noMultipleExtraTurns" }
  | { readonly kind: "noMassLandDenialOrMultipleExtraTurns" }
  | { readonly kind: "tutorsAllowed" }
  | { readonly kind: "expectedTurns"; readonly turns: number };

/** One bracket's rules, worded for a model prompt. */
export interface BracketBrief {
  /** Official name and intent, e.g. "Bracket 3 (Clash): more disruption, consistency and power". */
  readonly heading: string;
  /** One official rule per line, in English. */
  readonly rules: readonly string[];
}

/**
 * Each bracket's official name, what players expect there and about how many
 * turns they play before losing (`null` where Wizards states none), from the
 * text of 2026-12-14.
 */
const OFFICIAL: Readonly<
  Record<
    BracketLevel,
    {
      readonly name: string;
      readonly intent: string;
      readonly turns: number | null;
    }
  >
> = {
  1: { name: "Exhibition", intent: "theme and flavour over power", turns: 9 },
  2: {
    name: "Battlecruiser",
    intent: "longer, incremental games with low early pressure",
    turns: 8,
  },
  3: {
    name: "Clash",
    intent: "more disruption, consistency and power",
    turns: 7,
  },
  4: { name: "High-Power", intent: "explosive, well-tuned decks", turns: 5 },
  5: {
    name: "Unlimited",
    intent: "no restrictions, you are trying to win; includes cEDH",
    turns: null,
  },
};

function gameChangerRule(definition: BracketDefinition): BracketRule {
  const { maxGameChangers, maxPermanentFastMana } = definition;
  if (maxGameChangers === 0) return { kind: "noGameChangers" };
  if (!Number.isFinite(maxGameChangers)) return { kind: "anyGameChangers" };
  return {
    kind: "someGameChangers",
    max: maxGameChangers,
    fastMana: maxPermanentFastMana,
    fastManaCards: PERMANENT_FAST_MANA.join(", "),
  };
}

/** What a bracket forbids at the table, as one rule. */
function tableRules(definition: BracketDefinition): readonly BracketRule[] {
  const landDenial = definition.massLandDenial === "none";
  const extraTurns = definition.extraTurns === "noMultiple";
  if (landDenial && extraTurns) {
    return [{ kind: "noMassLandDenialOrMultipleExtraTurns" }];
  }
  if (landDenial) return [{ kind: "noMassLandDenial" }];
  return extraTurns ? [{ kind: "noMultipleExtraTurns" }] : [];
}

/**
 * The official rules of a bracket, in the order the plan lists them.
 *
 * @param level - target bracket of the request
 */
export function bracketRules(level: BracketLevel): readonly BracketRule[] {
  const definition = BRACKET_DEFINITIONS[level];
  const { turns } = OFFICIAL[level];
  return [
    gameChangerRule(definition),
    ...(definition.twoCardCombos === "none"
      ? [{ kind: "noTwoCardCombos" } as const]
      : []),
    ...tableRules(definition),
    // Models still apply the tutor limit Wizards dropped on 2025-10-21.
    ...(definition.maxGameChangers === 0
      ? [{ kind: "tutorsAllowed" } as const]
      : []),
    ...(turns === null ? [] : [{ kind: "expectedTurns", turns } as const]),
  ];
}

/** A rule as the copilot reads it. */
function ruleLine(rule: BracketRule): string {
  switch (rule.kind) {
    case "noGameChangers":
      return "No Game Changers";
    case "anyGameChangers":
      return "Unlimited Game Changers";
    case "someGameChangers": {
      const fastMana =
        rule.fastMana === 0
          ? "none of them Permanent Fast Mana"
          : `at most ${rule.fastMana} of them Permanent Fast Mana`;
      return `Up to ${rule.max} Game Changers, ${fastMana} (${rule.fastManaCards})`;
    }
    case "noTwoCardCombos":
      return "No two-card combos (game-ending, lockout or infinite)";
    case "noMassLandDenial":
      return "No mass land denial";
    case "noMultipleExtraTurns":
      return "No intent to take multiple extra turns";
    case "noMassLandDenialOrMultipleExtraTurns":
      return "No mass land denial or intent to take multiple extra turns";
    case "tutorsAllowed":
      return "Tutors are allowed unless they are Game Changers";
    case "expectedTurns":
      return `Expect to play about ${rule.turns} turns before you lose`;
    default: {
      const unhandled: never = rule;
      return unhandled;
    }
  }
}

/**
 * States a bracket's official rules for the copilot, one rule per line.
 *
 * @param level - target bracket of the request
 * @returns the bracket heading and its rules, from `BRACKET_DEFINITIONS`
 */
export function bracketBrief(level: BracketLevel): BracketBrief {
  const { name, intent } = OFFICIAL[level];
  return {
    heading: `Bracket ${level} (${name}): ${intent}`,
    rules: bracketRules(level).map(ruleLine),
  };
}
