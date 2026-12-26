/**
 * The plan of an AI build, from the wizard's answers and fixed sentences.
 *
 * Deck building, pure. The copilot reads the plan in English
 * (`formatDeckPlanForPrompt`). The player reviews the same plan in the site's
 * language: `DeckWizardPlan` words it from the ids (`strategyId`, `role.id`,
 * `bracketRules`), under `deck.wizardPlan` of the message catalogs.
 *
 * @module ai/deck-plan
 */
import type { Bracket, BuildRequest } from "@/app/api/ai/build/types";
import { bracketBrief } from "./bracket-brief";

/** The wizard's answers the plan is made from: the build request itself. */
export type DeckPlanRequest = BuildRequest;

/** A strategy the wizard has a plan of its own for. */
export type PlanStrategyId =
  | "aggro"
  | "control"
  | "combo"
  | "midrange"
  | "tokens"
  | "sacrifice"
  | "ramp"
  | "voltron";

/** What a group of cards does in the plan. */
export type PlanRoleId =
  | "lands"
  | "ramp"
  | "cardAdvantage"
  | "interaction"
  | "boardWipes"
  | "protection"
  | "earlyThreats"
  | "comboPieces"
  | "tokenMakers"
  | "payoffs"
  | "sacrificeOutlets"
  | "fodder"
  | "enhancements";

/** How many cards the plan gives a role. */
export interface DeckPlanRole {
  readonly id: PlanRoleId;
  /** The role's English name, for the copilot. */
  readonly role: string;
  /** A range of cards, e.g. "10-12". */
  readonly target: string;
}

/** The plan as the copilot reads it, in English, with the ids the site translates it from. */
export interface DeckPlan {
  /** The strategy the plan was written for, or `null` for the general plan. */
  readonly strategyId: PlanStrategyId | null;
  readonly gameplan: string;
  readonly winConditions: readonly string[];
  readonly roles: readonly DeckPlanRole[];
  readonly constraints: readonly string[];
}

const COLOR_NAMES = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
  C: "Colorless",
} as const;

const CORE_ROLES: readonly DeckPlanRole[] = [
  { id: "lands", role: "Lands", target: "36-38" },
  { id: "ramp", role: "Ramp", target: "10-12" },
  { id: "cardAdvantage", role: "Card advantage", target: "10-12" },
  { id: "interaction", role: "Interaction", target: "8-10" },
  { id: "boardWipes", role: "Board wipes", target: "2-3" },
  { id: "protection", role: "Protection", target: "3-5" },
];

interface StrategyPlan {
  readonly gameplan: string;
  readonly winConditions: readonly string[];
  readonly roleOverrides?: Readonly<Partial<Record<PlanRoleId, string>>>;
  readonly extraRoles?: readonly DeckPlanRole[];
}

const STRATEGY_PLANS: Readonly<Record<PlanStrategyId, StrategyPlan>> = {
  aggro: {
    gameplan:
      "Apply pressure early, keep the curve low, and convert tempo into lethal combat damage.",
    winConditions: [
      "Overwhelm the table through combat",
      "Finish weakened opponents with reach or an overrun effect",
    ],
    roleOverrides: { interaction: "8-10", protection: "4-6" },
    extraRoles: [
      { id: "earlyThreats", role: "Early threats", target: "14-18" },
    ],
  },
  control: {
    gameplan:
      "Develop resources while controlling the table, then turn card advantage into an inevitable finish.",
    winConditions: [
      "Protect a resilient late-game threat",
      "Lock in an advantage engine and close after stabilizing",
    ],
    roleOverrides: { interaction: "12-15", cardAdvantage: "12-14" },
  },
  combo: {
    gameplan:
      "Assemble a compact combo while using selection, tutors, and protection to pick the right window.",
    winConditions: [
      "Resolve the primary combo",
      "Use a synergistic backup combo or commander engine",
    ],
    extraRoles: [
      { id: "comboPieces", role: "Combo pieces and tutors", target: "10-14" },
    ],
  },
  midrange: {
    gameplan:
      "Build incremental value, answer the most important threats, and pivot from defense to pressure.",
    winConditions: [
      "Snowball a repeatable value engine",
      "Win combat with efficient, scalable threats",
    ],
  },
  tokens: {
    gameplan:
      "Build a wide token board, multiply its value, and protect the decisive attack.",
    winConditions: [
      "Overwhelm opponents with token combat damage",
      "Convert token creation into a non-combat payoff",
    ],
    extraRoles: [
      { id: "tokenMakers", role: "Token makers", target: "12-16" },
      { id: "payoffs", role: "Payoffs", target: "8-10" },
    ],
  },
  sacrifice: {
    gameplan:
      "Create disposable resources, sacrifice them for value, and recur key pieces faster than opponents can answer them.",
    winConditions: [
      "Drain the table through repeated sacrifice triggers",
      "Loop a recursion engine for decisive value",
    ],
    extraRoles: [
      { id: "sacrificeOutlets", role: "Sacrifice outlets", target: "8-10" },
      { id: "fodder", role: "Fodder and recursion", target: "12-16" },
    ],
  },
  ramp: {
    gameplan:
      "Accelerate ahead of the table and turn the mana advantage into high-impact threats.",
    winConditions: [
      "Resolve and protect oversized threats",
      "Convert excess mana into a scalable finisher",
    ],
    roleOverrides: { ramp: "14-16" },
  },
  voltron: {
    gameplan:
      "Develop the commander, protect it, and reach lethal commander damage efficiently.",
    winConditions: [
      "Deal 21 commander damage",
      "Use an evasive backup threat if the commander is contained",
    ],
    roleOverrides: { protection: "8-10" },
    extraRoles: [
      { id: "enhancements", role: "Enhancements and evasion", target: "12-16" },
    ],
  },
};

/**
 * Names a bracket the way the copilot prompt states the power level.
 *
 * @param bracket - target bracket of the build request
 * @returns the official bracket name and intent, e.g. "Bracket 3 (Clash): …"
 */
export function describeBracket(bracket: Bracket): string {
  return bracketBrief(bracket).heading;
}

function rolesFor(plan: StrategyPlan): readonly DeckPlanRole[] {
  const core = CORE_ROLES.map((role) => ({
    ...role,
    target: plan.roleOverrides?.[role.id] ?? role.target,
  }));
  return [...core, ...(plan.extraRoles ?? [])];
}

function isPlanStrategy(strategy: string): strategy is PlanStrategyId {
  return Object.hasOwn(STRATEGY_PLANS, strategy);
}

/**
 * Plans the build the player asked for.
 *
 * @param request - the wizard's answers; a strategy without a plan of its own gets the general one
 */
export function createDeckPlan(request: DeckPlanRequest): DeckPlan {
  const strategy = request.strategy.toLowerCase();
  const strategyId = isPlanStrategy(strategy) ? strategy : null;
  const resolved: StrategyPlan = strategyId
    ? STRATEGY_PLANS[strategyId]
    : {
        gameplan: `Build around ${request.strategy} while maintaining a balanced Commander shell.`,
        winConditions: [
          `Turn the ${request.strategy} theme into a decisive advantage`,
          "Use a resilient combat-based backup plan",
        ],
      };
  const colors = request.colors.map((color) => COLOR_NAMES[color]).join(", ");
  const commanderConstraint = request.commanderName
    ? `Use ${request.commanderName} as commander`
    : `Choose a commander with exactly ${colors} color identity`;
  const bracket = bracketBrief(request.bracket);

  return {
    strategyId,
    gameplan: resolved.gameplan,
    winConditions: resolved.winConditions,
    roles: rolesFor(resolved),
    constraints: [
      `${colors} color identity only`,
      commanderConstraint,
      request.budget === null
        ? "Favor accessible cards; no price cap"
        : `$${request.budget} maximum per card`,
      bracket.heading,
      ...bracket.rules,
    ],
  };
}

/** The plan as the text the copilot's prompt holds, in English. */
export function formatDeckPlanForPrompt(plan: DeckPlan): string {
  const roles = plan.roles
    .map(({ role, target }) => `- ${role}: ${target} cards`)
    .join("\n");
  const winConditions = plan.winConditions
    .map((item) => `- ${item}`)
    .join("\n");
  const constraints = plan.constraints.map((item) => `- ${item}`).join("\n");
  return `GAMEPLAN:\n${plan.gameplan}\n\nWIN CONDITIONS:\n${winConditions}\n\nROLE TARGETS:\n${roles}\n\nREVIEWED CONSTRAINTS:\n${constraints}`;
}
