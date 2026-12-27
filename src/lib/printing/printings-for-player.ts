/**
 * The printings a player's pins and saved rule give to cards that enter a deck
 * by their name alone (I-57 slices 5 and 11, requirements 2.1 to 2.3), and to
 * the cards of a deck the rule is applied to (slice 9).
 *
 * Deck building, server only. Gathers the pins, the rule, the player's own
 * printings and Scryfall's, and leaves the choice to `choosePrinting`: the pin,
 * then an owned printing when the rule says so, then the rule, then its fallback.
 *
 * A player who saved no rule gets an answer for their pinned cards only. The
 * others keep the printings of today: the owner's decision of 2026-12-27 (D-46).
 *
 * A deck with a rule of its own follows it in place of its owner's (slice 10): the deck meant is
 * always the one the cards go to.
 *
 * @module printing/printings-for-player
 */
import "server-only";
import { forEachSequential } from "@/lib/async/sequential";
import { prisma } from "@/lib/db/prisma";
import { printingColumns } from "@/lib/deck/store-card-faces";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { choosePrinting, type PrintingDecision } from "./choose-printing";
import { readDeckPrintingRule } from "./deck-printing-rule-store";
import { readPinnedCards } from "./pinned-cards";
import { pinFinder, type PinnedCard } from "./printing-pin";
import { readPins } from "./printing-pin-store";
import { readPrintingRule } from "./printing-preference-store";
import type { PrintingRule } from "./printing-rule";
import { resolvePrintings, type PrintingResolution } from "./resolve-printings";
import { MAX_RULED_NAMES, type RuledPrintingsAnswer } from "./ruled-printing";

/**
 * Most owned printings compared in one call: four Scryfall requests of 75 ids
 * when none is cached. Only a player who owns hundreds of printings of a few
 * basic lands goes past it.
 */
const MAX_OWNED_PRINTINGS = 300;

type Decision = PrintingDecision<ScryfallCard>;

/** What the collection decides. */
interface OwnedDecisions {
  readonly decided: ReadonlyMap<string, Decision>;
  /**
   * The cards the player owns whose printings Scryfall did not describe. The
   * rule must not answer for them: it would pass over the player's own copy.
   */
  readonly unknown: ReadonlySet<string>;
}

/** Chooses among the printings the player owns, matched by name (requirement 2.2). */
async function decideByCollection(
  userId: string,
  names: readonly string[],
  rule: PrintingRule
): Promise<OwnedDecisions> {
  const rows = await prisma.collectionCard.findMany({
    where: { userId, name: { in: [...names] }, quantity: { gt: 0 } },
    select: { name: true, scryfallId: true },
    distinct: ["scryfallId"],
    orderBy: { scryfallId: "asc" },
    take: MAX_OWNED_PRINTINGS,
  });
  const decided = new Map<string, Decision>();
  const unknown = new Set<string>();
  if (rows.length === 0) return { decided, unknown };

  const read = await platformCardsFromCache.read(
    rows.map(({ scryfallId }) => scryfallId)
  );
  const cards = new Map(
    read.kind === "read"
      ? read.cards.filter(isScryfallCard).map((card) => [card.id, card])
      : []
  );
  for (const [name, owned] of Map.groupBy(rows, (row) => row.name)) {
    const known = owned.flatMap(({ scryfallId }) => {
      const card = cards.get(scryfallId);
      return card ? [card] : [];
    });
    const decision = choosePrinting({ owned: known, printings: [] }, rule);
    if (decision.kind === "chosen") decided.set(name, decision);
    else if (known.length < owned.length) unknown.add(name);
  }
  return { decided, unknown };
}

/** The deck cards go to, and the signed-in player who owns it. */
export interface PrintingsTarget {
  readonly userId: string;
  /** Null for a deck about to be created: it has no rule of its own yet. */
  readonly deckId: string | null;
}

/** What a player set to choose printings: the rule in force, or null, and their pins. */
export interface OwnPrintings {
  /** The deck's own rule, else the one its owner saved for every deck. */
  readonly rule: PrintingRule | null;
  readonly isDeckRule: boolean;
  readonly pins: readonly PinnedCard[];
}

/** @throws when a rule or the pins cannot be read */
export async function readOwnPrintings({
  userId,
  deckId,
}: PrintingsTarget): Promise<OwnPrintings> {
  const [deckRule, accountRule, pins] = await Promise.all([
    deckId === null ? null : readDeckPrintingRule({ userId, deckId }),
    readPrintingRule(userId),
    readPins(userId),
  ]);
  return {
    rule: deckRule ?? accountRule,
    isDeckRule: deckRule !== null,
    pins,
  };
}

/** What the pins decide. */
interface PinDecisions {
  /** The pinned cards: `unavailable` for one Scryfall did not answer, which the rule must not decide. */
  readonly decided: ReadonlyMap<string, PrintingResolution>;
  /** The cards whose pinned printing is gone: the rule decides them. */
  readonly lost: readonly string[];
}

async function decideByPins(
  names: readonly string[],
  pins: readonly PinnedCard[]
): Promise<PinDecisions> {
  const pinOf = pinFinder(pins);
  const pinned = names.flatMap((name) => {
    const pin = pinOf(name);
    return pin ? [{ name, id: pin.scryfallId }] : [];
  });
  const readOf = await readPinnedCards([
    ...new Set(pinned.map(({ id }) => id)),
  ]);
  const decided = new Map<string, PrintingResolution>();
  const lost: string[] = [];
  for (const { name, id } of pinned) {
    const read = readOf(id);
    switch (read.state) {
      case "served":
        decided.set(name, {
          kind: "chosen",
          source: "pin",
          printing: read.card,
        });
        break;
      case "unknown":
        decided.set(name, { kind: "unavailable" });
        break;
      case "gone":
        lost.push(name);
        break;
      default: {
        const unknownRead: never = read;
        return unknownRead;
      }
    }
  }
  return { decided, lost };
}

/** What the rule gives to at most `MAX_RULED_NAMES` cards, the player's own copies first if it says so. */
async function decideUnder(
  userId: string,
  names: readonly string[],
  rule: PrintingRule
): Promise<ReadonlyMap<string, PrintingResolution>> {
  const { decided, unknown } = rule.ownedFirst
    ? await decideByCollection(userId, names, rule)
    : { decided: new Map<string, Decision>(), unknown: new Set<string>() };
  const byRule = await resolvePrintings(
    names.filter((name) => !decided.has(name) && !unknown.has(name)),
    rule
  );
  return new Map<string, PrintingResolution>([
    ...decided,
    ...byRule,
    ...[...unknown].map((name) => [name, { kind: "unavailable" }] as const),
  ]);
}

/**
 * The same for the cards of a deck, asked `MAX_RULED_NAMES` at a time, each time
 * within the resolver's own limit of searches, and kept a day: a Commander deck
 * takes one round. The rounds stop when one brings nothing, because Scryfall is
 * then silent; its cards and the next ones are `unavailable`.
 */
async function decideInRounds(
  userId: string,
  names: readonly string[],
  rule: PrintingRule
): Promise<ReadonlyMap<string, PrintingResolution>> {
  const decisions = new Map<string, PrintingResolution>(
    names.map((name) => [name, { kind: "unavailable" }])
  );
  let isSilent = false;
  const rounds = Array.from(
    { length: Math.ceil(names.length / MAX_RULED_NAMES) },
    (_, round) =>
      names.slice(round * MAX_RULED_NAMES, (round + 1) * MAX_RULED_NAMES)
  );
  await forEachSequential(rounds, async (asked) => {
    if (isSilent) return;
    const decided = await decideUnder(userId, asked, rule);
    for (const [name, resolution] of decided) decisions.set(name, resolution);
    isSilent = [...decided.values()].every(
      ({ kind }) => kind === "unavailable"
    );
  });
  return decisions;
}

/**
 * What the player's pins and rule give to the cards of a list.
 *
 * @param userId - the signed-in player
 * @param names - Scryfall's English card names, each once
 * @param own - from {@link readOwnPrintings}
 * @returns under a rule, what each card came to, by name; without one, the pinned
 *   cards Scryfall describes and no other
 * @throws when the collection cannot be read
 */
export async function decideOwnPrintings(
  userId: string,
  names: readonly string[],
  { rule, pins }: OwnPrintings
): Promise<ReadonlyMap<string, PrintingResolution>> {
  const { decided } = await decideByPins(names, pins);
  if (!rule) {
    return new Map([...decided].filter(([, { kind }]) => kind === "chosen"));
  }
  const byRule = await decideInRounds(
    userId,
    names.filter((name) => !decided.has(name)),
    rule
  );
  return new Map([...decided, ...byRule]);
}

/**
 * What the rule in force gives to the cards of a deck, the player's pins first.
 *
 * @param target - the deck, and its owner
 * @param names - Scryfall's English card names, each once
 * @returns what each card came to, by name; null when neither the deck nor the player has a rule
 * @throws when the rule, the pins or the collection cannot be read
 */
export async function printingDecisions(
  target: PrintingsTarget,
  names: readonly string[]
): Promise<ReadonlyMap<string, PrintingResolution> | null> {
  const own = await readOwnPrintings(target);
  return own.rule && decideOwnPrintings(target.userId, names, own);
}

/**
 * @param target - the deck the cards go to, and its owner
 * @param names - Scryfall's English card names, at most `MAX_RULED_NAMES`
 * @returns the printing of each card the pins or the rule could decide
 * @throws when the rule, the pins or the collection cannot be read
 */
export async function printingsForPlayer(
  target: PrintingsTarget,
  names: readonly string[]
): Promise<RuledPrintingsAnswer> {
  const { rule, pins } = await readOwnPrintings(target);
  const { decided, lost } = await decideByPins(names, pins);
  const left = names.filter((name) => !decided.has(name));
  const byRule = rule ? await decideUnder(target.userId, left, rule) : [];
  return {
    hasRule: rule !== null,
    ...(pins.length > 0 && { pins: { lost } }),
    printings: [...decided, ...byRule].flatMap(([name, decision]) =>
      decision.kind === "chosen"
        ? [
            {
              name,
              columns: printingColumns(decision.printing, decision.source),
            },
          ]
        : []
    ),
  };
}
