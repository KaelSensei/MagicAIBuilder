/**
 * The printings a player's saved rule gives to cards that enter a deck by their
 * name alone (I-57 slice 5, requirements 2.1 to 2.3), and to the cards of a deck
 * the rule is applied to (slice 9).
 *
 * Deck building, server only. Gathers the rule, the player's own printings and
 * Scryfall's, and leaves the choice to `choosePrinting`: an owned printing first
 * when the rule says so, then the rule, then its fallback.
 *
 * A player who saved no rule gets no answer, and their cards keep the printings
 * of today: the owner's decision of 2026-12-27 (D-46).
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
 * What the player's rule gives to the cards of a deck.
 *
 * The cards are asked `MAX_RULED_NAMES` at a time, each time within the
 * resolver's own limit of searches, and kept a day: a Commander deck takes one
 * round. The rounds stop when one brings nothing, because Scryfall is then
 * silent; its cards and the next ones are `unavailable`.
 *
 * @param userId - the signed-in player
 * @param names - Scryfall's English card names, each once
 * @returns what each card came to, by name; null when the player saved no rule
 * @throws when the rule or the collection cannot be read
 */
export async function printingDecisions(
  userId: string,
  names: readonly string[]
): Promise<ReadonlyMap<string, PrintingResolution> | null> {
  const rule = await readPrintingRule(userId);
  if (!rule) return null;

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
 * @param userId - the signed-in player
 * @param names - Scryfall's English card names, at most `MAX_RULED_NAMES`
 * @returns the printing of each card the rule could decide; none when the player
 *   saved no rule
 */
export async function printingsForPlayer(
  userId: string,
  names: readonly string[]
): Promise<RuledPrintingsAnswer> {
  const rule = await readPrintingRule(userId);
  if (!rule) return { hasRule: false, printings: [] };

  const decisions = await decideUnder(userId, names, rule);
  return {
    hasRule: true,
    printings: [...decisions].flatMap(([name, decision]) =>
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
