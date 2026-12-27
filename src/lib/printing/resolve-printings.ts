/**
 * The printing a rule gives to each card of a list, asked of Scryfall in batches
 * (I-57 slice 3, requirements 2.3, 2.5 and 3.6).
 *
 * Deck building, server only. Three steps:
 *
 * 1. the cards answered in the last day come from the shared card cache;
 * 2. `printingQueries` finds one printing of each other card, its fallback
 *    included;
 * 3. a last round reads every printing tied with the one found (the same release
 *    date, or the same price under `cheapest`), and `choosePrinting` breaks the
 *    tie. Scryfall breaks it its own way, and not always the same way.
 *
 * Reading all the printings of 100 staples would take about twenty pages; the
 * tied ones fit in three or four searches.
 *
 * It never throws and never blocks an addition: a card it could not ask about is
 * `unavailable`, and its caller keeps the printing it has. Pins, owned copies and
 * the player's own picks are the caller's to put before the rule (requirement
 * 2.1). Nothing adds a card through it yet: that is slice 5.
 *
 * @module printing/resolve-printings
 */
import "server-only";
import { createHash } from "node:crypto";
import { forEachSequential } from "@/lib/async/sequential";
import { logger } from "@/lib/logger";
import { exactNameTerm } from "@/lib/scryfall/exact-name";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import {
  fetchSearchPage,
  type UpstreamResult,
} from "@/lib/scryfall/server-fetch";
import {
  CARD_CACHE,
  readFreshEntries,
  storeServerCopies,
  type SharedCache,
} from "@/lib/scryfall/shared-cache";
import { SHARED_CACHE_NAMESPACE } from "@/lib/scryfall/shared-cache-keys";
import type {
  ScryfallCard,
  ScryfallSearchResponse,
} from "@/lib/scryfall/types";
import { choosePrinting, type PrintingDecision } from "./choose-printing";
import type { PrintingRule } from "./printing-rule";
import { printingQueries } from "./rule-query";
import {
  cardSearches,
  tieSearches,
  type NamedTerm,
  type PackedSearch,
  type TieTerm,
} from "./search-packs";

/**
 * Most searches one call sends (requirement 3.6: a 100-card list in at most 8).
 * At Scryfall's two a second they hold the runtime's queue for four seconds.
 */
export const MAX_SEARCHES = 8;

const LOG_CONTEXT = "Printing resolver";
const TOO_MANY_REQUESTS = 429;

/**
 * What a card came to.
 *
 * - `chosen`: the rule's printing, or its fallback, with the reason;
 * - `none`: Scryfall has no paper card of that name;
 * - `unavailable`: Scryfall did not answer, or the call ran out of searches.
 */
export type PrintingResolution =
  PrintingDecision<ScryfallCard> | { readonly kind: "unavailable" };

/** What the resolver reads through. */
export interface PrintingSearchSource {
  /** The first page of a Scryfall search: `fetchSearchPage` in production. */
  readonly search: (
    query: string
  ) => Promise<UpstreamResult<ScryfallSearchResponse>>;
  /**
   * Where a day's answers are kept: `CARD_CACHE` in production, whose rows live
   * 24 hours. "We only update prices for cards once per day"
   * (https://scryfall.com/docs/api/rate-limits, read 2026-12-27), so asking
   * again sooner gives the same answer, but for a set released that day.
   */
  readonly cache: SharedCache;
  /** The clock the cache's lifetime is measured on. */
  readonly now: () => Date;
}

const SCRYFALL: PrintingSearchSource = {
  search: (query) => fetchSearchPage({ query, page: 1, multilingual: false }),
  cache: CARD_CACHE,
  now: () => new Date(),
};

/** A search's cards, or null when it was not answered or not sent. */
type Answer = Pick<ScryfallSearchResponse, "data" | "has_more"> | null;

/**
 * Sends searches until the budget is spent or Scryfall fails. A failure stops
 * the rest, because each one may take ten seconds to time out; a search refused
 * as written (another 4xx) says nothing of the next one.
 */
function searchesWithin(
  budget: number,
  search: PrintingSearchSource["search"]
): (query: string) => Promise<Answer> {
  let left = budget;
  return async (query) => {
    if (left === 0) return null;
    left -= 1;
    const answer = await search(query);
    switch (answer.kind) {
      case "found":
        return answer.data;
      case "failed":
        logger.warn("Printing search failed", LOG_CONTEXT, {
          status: answer.status,
        });
        if (!isRefusedAsWritten(answer.status)) left = 0;
        return null;
      // The queue logged the 429 block itself.
      case "blocked":
      case "not_found":
        left = 0;
        return null;
      default: {
        const unknownAnswer: never = answer;
        return unknownAnswer;
      }
    }
  };
}

function isRefusedAsWritten(status: number | null): boolean {
  return (
    status !== null &&
    status >= 400 &&
    status < 500 &&
    status !== TOO_MANY_REQUESTS
  );
}

/** A card's own name: a reversible printing carries it twice (`scryfall/reversible.ts`). */
function wholeNameOf({ name }: ScryfallCard): string {
  const [front, back] = name.split(" // ");
  return front !== undefined && front === back ? front : name;
}

/** Whether `name` is this card's, whole. */
const isNamed = (card: ScryfallCard, name: string) =>
  normalizeImportedName(wholeNameOf(card)) === normalizeImportedName(name);

/** Whether `name` is the front of this double-faced card. */
const isFront = (card: ScryfallCard, name: string) =>
  normalizeImportedName(card.name.split(" // ")[0] ?? "") ===
  normalizeImportedName(name);

/**
 * The printings of one card in an answer. Scryfall's exact name matches either
 * side of a card: `!"Lightning Bolt"` also answers "Emeritus of Conflict //
 * Lightning Bolt" (checked 2026-12-27). The card of that whole name goes first,
 * then the one with that front, as decklists write it; a back never counts.
 */
function printingsNamed(
  name: string,
  cards: readonly ScryfallCard[]
): readonly ScryfallCard[] {
  const named = cards.filter((card) => isNamed(card, name));
  return named.length > 0 ? named : cards.filter((card) => isFront(card, name));
}

/** A card, and the printing one of the rule's searches answered for it. */
interface FoundCard extends NamedTerm {
  readonly printing: ScryfallCard;
}

/** What the first round found, by name, and the cards it could not ask about. */
interface FirstRound {
  readonly found: ReadonlyMap<string, FoundCard>;
  readonly unanswered: ReadonlySet<string>;
}

/** Finds one printing of each card with the rule's searches, in their order. */
async function findPrintings(
  cards: readonly NamedTerm[],
  rule: PrintingRule,
  ask: (query: string) => Promise<Answer>
): Promise<FirstRound> {
  const found = new Map<string, FoundCard>();
  const unanswered = new Set<string>();

  async function send(search: PackedSearch<NamedTerm>): Promise<void> {
    const answer = await ask(search.query);
    for (const { name, term } of search.cards) {
      const printing = answer && printingsNamed(name, answer.data)[0];
      if (printing) found.set(name, { name, term, printing });
      // Left out of the next searches: one of them could answer a fallback for
      // a card whose own rule was never asked.
      else if (!answer) unanswered.add(name);
    }
  }

  await forEachSequential(printingQueries(rule), ({ filter }) => {
    const left = cards.filter(
      ({ name }) => !found.has(name) && !unanswered.has(name)
    );
    return forEachSequential(cardSearches(left, filter), send);
  });
  return { found, unanswered };
}

/**
 * What another printing shares with the one found to tie with it under the rule's
 * order, or null when nothing can be looked up.
 */
function sharedTerm(printing: ScryfallCard, rule: PrintingRule): string | null {
  const price = printing.prices?.usd;
  if (rule.order.kind === "cheapest" && price) return `usd=${price}`;
  return printing.released_at ? `date=${printing.released_at}` : null;
}

/** The printings to choose from, and whether they hold every tied one. */
interface Candidates {
  readonly printings: readonly ScryfallCard[];
  readonly isComplete: boolean;
}

/** Reads the printings tied with each one found. */
async function withTies(
  found: ReadonlyMap<string, FoundCard>,
  rule: PrintingRule,
  ask: (query: string) => Promise<Answer>
): Promise<ReadonlyMap<string, Candidates>> {
  const candidates = new Map<string, Candidates>();
  const ties: TieTerm[] = [];
  for (const { name, term, printing } of found.values()) {
    const shared = sharedTerm(printing, rule);
    if (shared) ties.push({ name, term, shared });
    candidates.set(name, {
      printings: [printing],
      isComplete: shared === null,
    });
  }

  await forEachSequential(tieSearches(ties), async ({ query, cards }) => {
    const answer = await ask(query);
    if (!answer) return;
    for (const { name } of cards) {
      const alone = candidates.get(name)?.printings ?? [];
      candidates.set(name, {
        printings: [...alone, ...printingsNamed(name, answer.data)],
        isComplete: !answer.has_more,
      });
    }
  });
  return candidates;
}

const decide = (
  printings: readonly ScryfallCard[],
  rule: PrintingRule
): PrintingDecision<ScryfallCard> =>
  choosePrinting({ owned: [], printings }, rule);

/**
 * The cache row of one card under one rule: the searches the rule compiles to and
 * the name, hashed. A changed compiler or code list so never reads an old answer.
 * The row holds the printing, as every row of the table does.
 */
function cacheRowKey(name: string, rule: PrintingRule): string {
  const filters = printingQueries(rule).map(({ filter }) => filter);
  const digest = createHash("sha256")
    .update(JSON.stringify([normalizeImportedName(name), ...filters]))
    .digest("hex");
  return `${SHARED_CACHE_NAMESPACE}printing:${digest}`;
}

/** The cards answered in the last day, by name. */
async function readCached(
  names: readonly string[],
  rule: PrintingRule,
  { cache, now }: PrintingSearchSource
): Promise<ReadonlyMap<string, PrintingResolution>> {
  const keys = new Map(names.map((name) => [name, cacheRowKey(name, rule)]));
  const entries = await readFreshEntries(cache, [...keys.values()], now());
  const cached = new Map<string, PrintingResolution>();
  for (const [name, key] of keys) {
    const printing = entries.get(key);
    if (isScryfallCard(printing)) cached.set(name, decide([printing], rule));
  }
  return cached;
}

/**
 * Resolves the printing of each card under a rule.
 *
 * @param names - Scryfall's English card names, whole or front face; a repeated
 *   name is asked once
 * @param rule - the player's rule, or the product's default; `ownedFirst` is not
 *   applied here
 * @param source - Scryfall, the cache and the clock; the production ones by default
 * @returns what each name came to, by the name given
 */
export async function resolvePrintings(
  names: readonly string[],
  rule: PrintingRule,
  source: PrintingSearchSource = SCRYFALL
): Promise<ReadonlyMap<string, PrintingResolution>> {
  const wanted = [...new Set(names)];
  const cached = await readCached(wanted, rule, source);

  const askable: NamedTerm[] = [];
  const unaskable = new Set<string>();
  for (const name of wanted) {
    if (cached.has(name)) continue;
    const term = exactNameTerm(name);
    if (term === null) unaskable.add(name);
    else askable.push({ name, term });
  }

  const ask = searchesWithin(MAX_SEARCHES, source.search);
  const { found, unanswered } = await findPrintings(askable, rule, ask);
  const candidates = await withTies(found, rule, ask);

  const resolutionOf = (name: string): PrintingResolution => {
    const known = cached.get(name);
    if (known) return known;
    const choice = candidates.get(name);
    if (choice) return decide(choice.printings, rule);
    return unaskable.has(name) || unanswered.has(name)
      ? { kind: "unavailable" }
      : { kind: "none" };
  };
  const resolutions = new Map(wanted.map((name) => [name, resolutionOf(name)]));

  // A choice made without all its ties may change once they are read, and a name
  // Scryfall does not have is the caller's own text: neither is kept.
  const settled = [...candidates].flatMap(([name, { isComplete }]) => {
    const resolution = resolutions.get(name);
    return isComplete && resolution?.kind === "chosen"
      ? [{ rowKey: cacheRowKey(name, rule), value: resolution.printing }]
      : [];
  });
  await storeServerCopies(source.cache, settled, source.now());
  return resolutions;
}
