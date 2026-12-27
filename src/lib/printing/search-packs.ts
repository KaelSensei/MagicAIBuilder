/**
 * Many cards in few Scryfall searches (I-57 requirement 3.6).
 *
 * Deck building, pure. Scryfall takes a query of at most 1,000 Unicode
 * characters (https://scryfall.com/docs/api/cards/search, read 2026-12-27) and
 * two searches a second, so names are joined with `or` up to that length. A
 * full search holds fewer names than the 175 cards of one page.
 *
 * @module printing/search-packs
 */

/** Longest query Scryfall accepts, in characters. */
const MAX_QUERY_LENGTH = 1000;

/**
 * Most groups in parentheses in one query. Scryfall refuses more with a 400:
 * "Your search may not contain more than twenty (20) nested conditions". Its
 * documentation does not say so: met on api.scryfall.com, 2026-12-27.
 */
const MAX_NESTED_CONDITIONS = 20;

/** Whether Scryfall accepts a query. A name's own parentheses count too, which errs on the safe side. */
const isAccepted = (query: string) =>
  query.length <= MAX_QUERY_LENGTH &&
  query.split("(").length - 1 <= MAX_NESTED_CONDITIONS;

/** A card to ask for, with Scryfall's term for its exact name (`exact-name.ts`). */
export interface NamedTerm {
  readonly name: string;
  readonly term: string;
}

/** A printing already found, and what another printing must share to tie with it. */
export interface TieTerm extends NamedTerm {
  /** `date=2026-10-02` or `usd=1.57`. */
  readonly shared: string;
}

/** One search, and the cards it asks for. */
export interface PackedSearch<Card extends NamedTerm> {
  readonly query: string;
  readonly cards: readonly Card[];
}

/** Fills each search with as many cards as its query can hold, in the order given. */
function pack<Card extends NamedTerm>(
  cards: readonly Card[],
  write: (cards: readonly Card[]) => string
): readonly PackedSearch<Card>[] {
  const packs: Card[][] = [];
  for (const card of cards) {
    const last = packs.at(-1);
    if (last && isAccepted(write([...last, card]))) {
      last.push(card);
    } else {
      packs.push([card]);
    }
  }
  return packs.map((members) => ({ query: write(members), cards: members }));
}

/** One of the cards: a lone one needs no parentheses. */
function anyOf(cards: readonly NamedTerm[]): string {
  const terms = cards.map(({ term }) => term).join(" or ");
  return cards.length === 1 ? terms : `(${terms})`;
}

/**
 * The searches that ask for one printing of each card.
 *
 * @param cards - the cards, each once
 * @param filter - what `printingQueries` compiled the rule to
 */
export function cardSearches(
  cards: readonly NamedTerm[],
  filter: string
): readonly PackedSearch<NamedTerm>[] {
  return pack(cards, (members) => `${anyOf(members)} ${filter}`);
}

/**
 * The searches that ask for every printing tied with the one found. Cards that
 * share a date or a price are asked for together, which keeps them few.
 *
 * The rule's exclusions and `game:paper` are left out: `choosePrinting` applies
 * them.
 *
 * @param ties - the cards, each once, with what their printings share
 */
export function tieSearches(
  ties: readonly TieTerm[]
): readonly PackedSearch<TieTerm>[] {
  const inGroups = ties.toSorted((a, b) => (a.shared < b.shared ? -1 : 1));
  return pack(inGroups, writeTies);
}

/**
 * `date=2026-10-02 (!"A" or !"B") or date=1997-10-14 !"C" unique:prints`. "And"
 * binds before "or" (checked 2026-12-27), so only a group of several cards needs
 * parentheses: a hundred prices, one card each, would go over the limit.
 */
function writeTies(ties: readonly TieTerm[]): string {
  const groups = new Map<string, TieTerm[]>();
  for (const tie of ties) {
    const group = groups.get(tie.shared);
    if (group) group.push(tie);
    else groups.set(tie.shared, [tie]);
  }
  const terms = [...groups].map(
    ([shared, members]) => `${shared} ${anyOf(members)}`
  );
  return `${terms.join(" or ")} unique:prints`;
}
