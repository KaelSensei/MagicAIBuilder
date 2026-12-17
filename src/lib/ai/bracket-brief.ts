// The official bracket rules as the copilot is told them, read from the same
// table the bracket estimate uses so the two cannot disagree.
import {
  BRACKET_DEFINITIONS,
  PERMANENT_FAST_MANA,
  type BracketDefinition,
  type BracketLevel,
} from "@/lib/constants/brackets";

/** One bracket's rules, worded for a model prompt. */
export interface BracketBrief {
  /** Official name and intent, e.g. "Bracket 3 (Clash): more disruption, consistency and power". */
  readonly heading: string;
  /** One official rule per line, shown to the player and given to the model. */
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

/** What a bracket forbids at the table, as phrases. */
function tableProhibitions(definition: BracketDefinition): readonly string[] {
  return [
    ...(definition.massLandDenial === "none" ? ["mass land denial"] : []),
    ...(definition.extraTurns === "noMultiple"
      ? ["intent to take multiple extra turns"]
      : []),
  ];
}

function gameChangerRule(definition: BracketDefinition): string {
  const { maxGameChangers, maxPermanentFastMana } = definition;
  if (maxGameChangers === 0) return "No Game Changers";
  if (!Number.isFinite(maxGameChangers)) return "Unlimited Game Changers";
  const fastMana =
    maxPermanentFastMana === 0
      ? "none of them Permanent Fast Mana"
      : `at most ${maxPermanentFastMana} of them Permanent Fast Mana`;
  return `Up to ${maxGameChangers} Game Changers, ${fastMana} (${PERMANENT_FAST_MANA.join(", ")})`;
}

function briefFor(definition: BracketDefinition): BracketBrief {
  const atTable = tableProhibitions(definition);
  const { name, intent, turns } = OFFICIAL[definition.level];
  return {
    heading: `Bracket ${definition.level} (${name}): ${intent}`,
    rules: [
      gameChangerRule(definition),
      ...(definition.twoCardCombos === "none"
        ? ["No two-card combos (game-ending, lockout or infinite)"]
        : []),
      ...(atTable.length > 0 ? [`No ${atTable.join(" or ")}`] : []),
      // Models still apply the tutor limit Wizards dropped on 2025-10-21.
      ...(definition.maxGameChangers === 0
        ? ["Tutors are allowed unless they are Game Changers"]
        : []),
      ...(turns === null
        ? []
        : [`Expect to play about ${turns} turns before you lose`]),
    ],
  };
}

/**
 * States a bracket's official rules for the copilot, one rule per line.
 *
 * @param level - target bracket of the request
 * @returns the bracket heading and its rules, from `BRACKET_DEFINITIONS`
 */
export function bracketBrief(level: BracketLevel): BracketBrief {
  return briefFor(BRACKET_DEFINITIONS[level]);
}
