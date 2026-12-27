/**
 * The printings a player's saved rule gives to cards that enter a deck by their
 * name alone (I-57 slice 5, requirements 2.1 to 2.3).
 *
 * Deck building, server only. Gathers the rule, the player's own printings and
 * Scryfall's, and leaves the choice to `choosePrinting`: an owned printing first
 * when the rule says so, then the rule, then its fallback.
 *
 * A player who saved no rule gets no answer from the product's default: whether
 * it applies to them is decision D-46, still open.
 *
 * @module printing/printings-for-player
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { printingColumns } from "@/lib/deck/store-card-faces";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { choosePrinting, type PrintingDecision } from "./choose-printing";
import { readPrintingRule } from "./printing-preference-store";
import type { PrintingRule } from "./printing-rule";
import { resolvePrintings } from "./resolve-printings";
import type { RuledPrintingsAnswer } from "./ruled-printing";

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

  const { decided, unknown } = rule.ownedFirst
    ? await decideByCollection(userId, names, rule)
    : { decided: new Map<string, Decision>(), unknown: new Set<string>() };
  const byRule = await resolvePrintings(
    names.filter((name) => !decided.has(name) && !unknown.has(name)),
    rule
  );
  return {
    hasRule: true,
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
