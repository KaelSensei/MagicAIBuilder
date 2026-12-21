/**
 * The before-and-after report of the completion engine (I-76 slice 7, requirements 13.1 to 13.3):
 * twelve partial decks, real cards recorded from Scryfall on 2026-12-14, the real engine.
 *
 * A change of the picking rule, of the roles or of the targets changes the report, and CI fails
 * until it is regenerated with `pnpm vitest run completion-report -u`. Read its diff: it is the
 * review of the change. Costs are absent, since the engine reads no price yet.
 */
import { describe, expect, it } from "vitest";
import type { BracketLevel } from "@/lib/constants/brackets";
import { isScryfallCard } from "@/lib/scryfall/guards";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeck } from "@/test/builders/deck";
import { averageManaValue } from "./average-mana-value";
import { countDeckCards } from "./deck-size";
import recorded from "./fixtures/completion-cards-2026-12-14.json";
import { isLegalCandidate } from "./legal-candidate";
import {
  COMPLETION_RULE_VERSION,
  proposeCompletion,
  type CompletionCandidate,
  type CompletionProposal,
} from "./propose-completion";
import { ROLE_TARGETS } from "./role-targets";
import { SLOT_ROLES_VERSION } from "./slot-roles";
import { makeDeckCard } from "./store-card-faces";
import type { Deck, DeckCard } from "./types";

const CARDS = new Map(
  (recorded as readonly unknown[])
    .filter(isScryfallCard)
    .map((card) => [card.name, card] as const)
);

function cardNamed(name: string): ScryfallCard {
  const card = CARDS.get(name);
  if (card === undefined) throw new Error(`${name} was not recorded`);
  return card;
}

const rowOf = (name: string, overrides: Partial<DeckCard> = {}): DeckCard => ({
  ...makeDeckCard(cardNamed(name)),
  isGameChanger: cardNamed(name).game_changer === true,
  ...overrides,
});

/** One partial deck. Every other recorded card is owned unless `owned` lists the collection. */
interface Fixture {
  readonly title: string;
  readonly bracket: BracketLevel;
  readonly commander: string;
  readonly partner?: string;
  readonly companion?: string;
  /** Card names and how many of each. */
  readonly chosen: Readonly<Record<string, number>>;
  readonly considering?: readonly string[];
  readonly owned?: readonly string[];
}

const FIXTURES: readonly Fixture[] = [
  {
    title: "Bracket 1",
    bracket: 1,
    commander: "Meren of Clan Nel Toth",
    chosen: { Forest: 15, Swamp: 15, "Grizzly Bears": 1 },
  },
  {
    title: "Bracket 2",
    bracket: 2,
    commander: "Talrand, Sky Summoner",
    chosen: { Island: 30, Counterspell: 1, Ponder: 1 },
  },
  {
    title: "Bracket 3",
    bracket: 3,
    commander: "Edgar Markov",
    chosen: { Plains: 12, Swamp: 12, Mountain: 11, "Serra Angel": 1 },
  },
  {
    title: "Bracket 4",
    bracket: 4,
    commander: "Meren of Clan Nel Toth",
    chosen: { Forest: 15, Swamp: 15 },
  },
  {
    title: "Bracket 5",
    bracket: 5,
    commander: "Edgar Markov",
    chosen: { Plains: 9, Swamp: 10, Mountain: 9 },
  },
  {
    title: "A partner pair",
    bracket: 3,
    commander: "Tymna the Weaver",
    partner: "Thrasios, Triton Hero",
    chosen: { Forest: 9, Island: 9, Swamp: 9, Plains: 9 },
  },
  {
    title: "A Background",
    bracket: 2,
    commander: "Wilson, Refined Grizzly",
    partner: "Raised by Giants",
    chosen: { Forest: 36, "Runeclaw Bear": 1, "Balduvian Bears": 1 },
  },
  {
    title: "A companion",
    bracket: 2,
    commander: "Ayli, Eternal Pilgrim",
    companion: "Lurrus of the Dream-Den",
    chosen: { Plains: 18, Swamp: 18 },
  },
  {
    title: "One colour, with cards under consideration",
    bracket: 3,
    commander: "Krenko, Mob Boss",
    chosen: { Mountain: 36, "Hill Giant": 1 },
    considering: ["Vandalblast", "Mind's Eye"],
  },
  {
    title: "Five colours, 40 cards chosen",
    bracket: 3,
    commander: "Kenrith, the Returned King",
    chosen: {
      "Command Tower": 1,
      Forest: 7,
      Island: 7,
      Swamp: 7,
      Mountain: 7,
      Plains: 7,
      "Sol Ring": 1,
      "Rhystic Study": 1,
      "Smothering Tithe": 1,
      Farewell: 1,
    },
  },
  {
    title: "95 cards chosen",
    bracket: 2,
    commander: "Krenko, Mob Boss",
    // Filler copies stand for cards that do no job: the engine reads roles, not names, here.
    chosen: { Mountain: 37, "Sol Ring": 1, "Hill Giant": 57 },
  },
  {
    title: "An empty collection",
    bracket: 2,
    commander: "Talrand, Sky Summoner",
    chosen: { Island: 36 },
    owned: [],
  },
];

function deckOf(fixture: Fixture): Deck {
  return aDeck({
    commander: rowOf(fixture.commander),
    partner: fixture.partner ? rowOf(fixture.partner) : null,
    companion: fixture.companion ? rowOf(fixture.companion) : null,
    cards: [
      ...Object.entries(fixture.chosen).map(([name, quantity]) =>
        rowOf(name, { quantity })
      ),
      ...(fixture.considering ?? []).map((name) =>
        rowOf(name, { zone: "maybeboard" })
      ),
    ],
  });
}

function poolOf({
  commander,
  partner,
  companion,
  chosen,
  considering = [],
  owned = [...CARDS.keys()],
}: Fixture): readonly CompletionCandidate[] {
  const played = new Set([
    commander,
    partner,
    companion,
    ...Object.keys(chosen),
  ]);
  return owned
    .filter((name) => !played.has(name))
    .map((name) => ({
      card: cardNamed(name),
      availability: considering.includes(name)
        ? "considering"
        : "ownedMayBeInAnotherDeck",
    }));
}

const propose = (fixture: Fixture, pool = poolOf(fixture)) =>
  proposeCompletion({ deck: deckOf(fixture), bracket: fixture.bracket, pool });

/** The deck once the player has added everything proposed, the basic lands included. */
const completed = (
  deck: Deck,
  { lines, basicLands }: CompletionProposal
): Deck => ({
  ...deck,
  cards: [
    ...deck.cards,
    ...lines.map(({ card }) => rowOf(card.name)),
    ...basicLands.basics
      .filter(({ count }) => count > 0)
      .map(({ name, count }) => rowOf(name, { quantity: count })),
  ],
});

/** The basics given, with each colour's land sources and its target when one decided. */
function basicsOf({ landSlots, basicLands }: CompletionProposal): string {
  if (landSlots === 0) return "none";
  if (basicLands.split !== "bySourceTargets")
    return `${basicLands.split}: ${basicLands.basics.map(({ name, count }) => `${name} ×${count}`).join(", ")}`;
  return basicLands.basics
    .map(
      ({ name, count, sources, target }) =>
        `${name} ×${count} (${sources} of ${target ?? "no target"})`
    )
    .join(", ");
}

/** The cards a rule kept out, as the page shows them, then their number (13.2). */
function keptOutOf({ drops: { shown, total } }: CompletionProposal): string {
  if (total === 0) return "none";
  const named = shown.map(({ name, reason }) =>
    "limit" in reason
      ? `${name} (${reason.rule} ${reason.limit})`
      : `${name} (${reason.rule})`
  );
  return `${named.join(", ")}; ${total} in all`;
}

const averageOf = (deck: Deck) => averageManaValue(deck.cards).toFixed(2);

const gameChangersOf = ({ commander, partner, cards }: Deck) =>
  [commander, partner, ...cards.filter(({ zone }) => zone === "main")].filter(
    (card) => card?.isGameChanger
  ).length;

function sectionOf(fixture: Fixture): string {
  const deck = deckOf(fixture);
  const proposal = propose(fixture);
  const after = completed(deck, proposal);
  const short = new Map(
    proposal.shortfalls.map((shortfall) => [shortfall.role, shortfall])
  );
  return [
    `## ${fixture.title}`,
    "",
    `${[fixture.commander, fixture.partner].filter(Boolean).join(" + ")}, Bracket ${fixture.bracket}, ${countDeckCards(deck)} cards.`,
    "",
    `- Open slots: ${proposal.openSlots}; kept for lands: ${proposal.landSlots}; proposed: ${proposal.lines.length}; left: ${proposal.slotsLeft}`,
    `- Basic lands: ${basicsOf(proposal)}`,
    `- Average mana value: ${averageOf(deck)} → ${averageOf(after)}`,
    `- Game Changers: ${gameChangersOf(deck)} → ${gameChangersOf(after)}`,
    ...ROLE_TARGETS[fixture.bracket].flatMap(({ slot, min, max }) => {
      if (slot === "lands") return [];
      const shortfall = short.get(slot);
      const aim = max === null ? `${min}+` : `${min}–${max}`;
      return [
        `- ${slot} (${aim}): ${shortfall ? `${shortfall.missing} missing, ${shortfall.because}` : "reached"}`,
      ];
    }),
    `- Kept out by a rule: ${keptOutOf(proposal)}`,
    "",
    ...proposal.lines.map(
      ({ card, availability, fills }, index) =>
        `${index + 1}. ${card.name}${availability === "considering" ? " (Considering)" : ""}: ${fills.map(({ role, from }) => `${role} ${from} → ${from + 1}`).join(", ")}`
    ),
    "",
  ].join("\n");
}

it("is the report on record", async () => {
  const report = [
    "# What the completion engine proposes for twelve partial decks",
    "",
    `Picking rule ${COMPLETION_RULE_VERSION}, role definitions ${SLOT_ROLES_VERSION}. Generated by \`completion-report.test.ts\`; regenerate with \`pnpm vitest run completion-report -u\` and review the diff.`,
    "",
    ...FIXTURES.map(sectionOf),
  ].join("\n");

  await expect(report).toMatchFileSnapshot(
    "./fixtures/completion-report.snapshot.txt"
  );
});

describe.each(FIXTURES)("$title", (fixture) => {
  it("proposes the same whatever the order of the collection", () => {
    expect(propose(fixture, poolOf(fixture).toReversed())).toEqual(
      propose(fixture)
    );
  });

  it("gives the figures of the deck as it is and with the proposed cards (7.4)", () => {
    const deck = deckOf(fixture);
    const proposal = propose(fixture);
    const after = completed(deck, proposal);

    expect(proposal.figures).toMatchObject({
      before: {
        averageManaValue: averageManaValue(deck.cards),
        gameChangers: gameChangersOf(deck),
      },
      after: {
        averageManaValue: averageManaValue(after.cards),
        gameChangers: gameChangersOf(after),
      },
    });
  });

  it("proposes each card once, legal in the deck as it was, within the open slots", () => {
    const deck = deckOf(fixture);
    const { lines, openSlots, landSlots, slotsLeft } = propose(fixture);

    expect(new Set(lines.map(({ card }) => card.name)).size).toBe(lines.length);
    expect(
      lines.filter(({ card }) => !isLegalCandidate(card, deck, fixture.bracket))
    ).toEqual([]);
    expect(lines.length + landSlots + slotsLeft).toBe(openSlots);
  });

  it("leaves only the player's own slots open once the cards and the basics are added (6.2)", () => {
    const deck = deckOf(fixture);
    const proposal = propose(fixture);

    expect(countDeckCards(completed(deck, proposal))).toBe(
      countDeckCards(deck) + proposal.openSlots - proposal.slotsLeft
    );
  });
});
