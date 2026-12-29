/**
 * Creating a deck's builds, reading them back and editing their cards (I-55 slices 2, 3 and 8,
 * requirements 2.2, 2.3, 2.5, 3.3, 3.4, 4.4, 4.8).
 *
 * Deck building, application, on the `DeckBuildStore` port and a card lookup. A creation names the
 * main build the player saw, by its fingerprint; it is checked before Scryfall is asked and again
 * when the build is stored. Nothing here changes the main build.
 *
 * Not responsible for: what an edit does to a build (`build-edits.ts`), its review
 * (`deck-build-review-use-cases.ts`), its legality and its bracket estimate (`build-figures.ts`).
 *
 * @module deck/builds/deck-build-use-cases
 */
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import {
  buildChangeKind,
  resolveBuild,
  type BuildChange,
  type BuildChangeKind,
  type BuildChangeStatus,
  type BuildList,
} from "@/lib/deck/deck-build";
import { decklistAsItsFormatReadsIt } from "@/lib/deck/decklist-command-zone";
import { isDeckFormat } from "@/lib/deck/formats";
import { parseTextDecklist } from "@/lib/deck/import";
import type { PreviewedList } from "@/lib/deck/import-corrections";
import type { DecklistLookup } from "@/lib/deck/import-lookup";
import { decklistLines, printedLineText } from "@/lib/deck/import-printings";
import { isEmptiedVersion } from "@/lib/deck/played-build";
import { restoredDeck } from "@/lib/deck/snapshot-restore";
import type { PrintingColumns } from "@/lib/deck/types";
import type { BuildEdit } from "./build-edit";
import { editBuild } from "./build-edits";
import { MAX_CHANGES_PER_BUILD } from "./build-limits";
import { cardsOfOtherDeck, type OtherDeckCards } from "./other-deck-cards";
import {
  buildCardOf,
  buildListOf,
  changesBetween,
  type BuildCard,
} from "./build-rows";
import type {
  BuildDetails,
  BuildNotCreated,
  BuildSummary,
  DeckBuildStore,
  PlayerBuild,
  PlayerDeck,
} from "./deck-build-store";
import { reviewFirst } from "./build-review";
import { mainFingerprint } from "./main-fingerprint";
import { parseSwapList, type SwapList } from "./swap-list-parse";
import { listToLookUp, swappedCards, type SwappedCards } from "./swapped-cards";
import { inRuledPrintings, namesForTheRule, wantedCards } from "./wanted-list";

/** What a new build starts as. */
export type BuildSource =
  | { readonly kind: "main" }
  | { readonly kind: "snapshot"; readonly snapshotId: string }
  /** Another deck of the player, in the same format (2.3). */
  | { readonly kind: "deck"; readonly deckId: string }
  /** `locale` is the page's: names printed in its language are read too (I-11). */
  | { readonly kind: "list"; readonly text: string; readonly locale: string };

/** A build to create. */
export interface CreateBuildRequest {
  readonly deck: PlayerDeck;
  readonly details: BuildDetails;
  readonly source: BuildSource;
  /** The main build the player saw. */
  readonly mainFingerprint: string;
}

/** What the use cases reach through. */
export interface DeckBuildPorts {
  readonly store: DeckBuildStore;
  /** The importer's own lookup. @throws {CardLookupError} when Scryfall does not answer */
  readonly lookUpList: <List extends PreviewedList>(
    list: List,
    locale: string
  ) => Promise<{ readonly list: List; readonly lookup: DecklistLookup }>;
  /** What the printing rule in force in the deck gives these cards, by name; never throws. */
  readonly printingsByRule: (
    deck: PlayerDeck,
    names: readonly string[]
  ) => Promise<ReadonlyMap<string, PrintingColumns>>;
}

/** Why the cards asked for make no build. Nothing is stored. */
export type BuildRefusal =
  | { readonly kind: "snapshot-not-found" }
  | Exclude<OtherDeckCards, { readonly kind: "read" }>
  | { readonly kind: "empty-list" }
  /** The names no single card answers, and the lines that name none, as pasted. */
  | {
      readonly kind: "unread-lines";
      readonly unknownCards: readonly string[];
      readonly unreadLines: readonly string[];
    }
  /** The lines of a swap list the main build cannot follow, as pasted (3.7). */
  | Exclude<SwappedCards, { readonly kind: "swapped" }>
  | { readonly kind: "too-many-changes"; readonly changes: number };

/** How a creation ended; only `created` stored something. */
export type CreateBuildResult =
  | {
      readonly kind: "created";
      readonly build: BuildSummary;
      /** Lines whose printing Scryfall does not have: the card is in, in another printing. */
      readonly printingsNotFound: readonly string[];
    }
  | { readonly kind: BuildNotCreated }
  | BuildRefusal;

/** The main build, its rows read as a build's cards. */
interface MainCards extends PlayerDeck {
  readonly format: string;
  readonly cards: readonly BuildCard[];
}

/** The cards the build should hold. */
interface Wanted {
  readonly kind: "wanted";
  readonly cards: readonly BuildCard[];
  readonly printingsNotFound: readonly string[];
}

/** @throws when the store fails or Scryfall does not answer; nothing is then stored */
export async function createDeckBuild(
  { deck, details, source, mainFingerprint: seen }: CreateBuildRequest,
  ports: DeckBuildPorts
): Promise<CreateBuildResult> {
  const stored = await ports.store.readMain(deck);
  if (stored === null) return { kind: "not-found" };
  if (mainFingerprint(stored.cards) !== seen) return { kind: "stale" };

  const main = { ...deck, ...stored, cards: stored.cards.map(buildCardOf) };
  const wanted = await cardsWanted(source, main, ports);
  if (wanted.kind !== "wanted") return wanted;
  const changes = changesBetween(main.cards, wanted.cards);
  if (changes.length > MAX_CHANGES_PER_BUILD) {
    return { kind: "too-many-changes", changes: changes.length };
  }
  const created = await ports.store.create(deck, {
    details,
    changes,
    mainFingerprint: seen,
  });
  if (created.kind !== "created") return created;
  const { printingsNotFound } = wanted;
  return { kind: "created", build: created.summary, printingsNotFound };
}

async function cardsWanted(
  source: BuildSource,
  main: MainCards,
  ports: DeckBuildPorts
): Promise<Wanted | BuildRefusal> {
  switch (source.kind) {
    case "main":
      return { kind: "wanted", cards: main.cards, printingsNotFound: [] };
    case "snapshot": {
      const snapshot = await ports.store.readSnapshot(main, source.snapshotId);
      return snapshot && !isEmptiedVersion(snapshot.cardList)
        ? cardsOfSnapshot(snapshot.cardList, main)
        : { kind: "snapshot-not-found" };
    }
    case "list":
      return cardsOfList(source, main, ports);
    case "deck": {
      const other = await cardsOfOtherDeck(source.deckId, main, ports.store);
      return other.kind === "read"
        ? { kind: "wanted", cards: other.cards, printingsNotFound: [] }
        : other;
    }
    default: {
      const unknown: never = source;
      return unknown;
    }
  }
}

/**
 * The cards of a saved version, to compare with a build (3.8): the ones a build made from it would
 * hold.
 *
 * @returns null when this deck of the player has no such version
 * @throws when the stored list cannot be read
 */
export async function readVersionCards(
  deck: PlayerDeck,
  snapshotId: string,
  store: Pick<DeckBuildStore, "readMain" | "readSnapshot">
): Promise<readonly BuildCard[] | null> {
  const [main, snapshot] = await Promise.all([
    store.readMain(deck),
    store.readSnapshot(deck, snapshotId),
  ]);
  if (!main || !snapshot || isEmptiedVersion(snapshot.cardList)) return null;
  const cards = main.cards.map(buildCardOf);
  return cardsOfSnapshot(snapshot.cardList, { ...deck, ...main, cards }).cards;
}

/** A snapshot says what the deck held, but one without categories cannot say which companion. */
function cardsOfSnapshot(cardList: unknown, main: MainCards): Wanted {
  const { cards, companion } = restoredDeck("", cardList);
  const mainCompanion =
    companion.kind === "unrecorded"
      ? main.cards.filter((row) => commandSlotOf(row) === "companion")
      : [];
  return {
    kind: "wanted",
    cards: [...cards.map(buildCardOf), ...mainCompanion],
    printingsNotFound: [],
  };
}

async function cardsOfList(
  { text, locale }: Extract<BuildSource, { kind: "list" }>,
  main: MainCards,
  ports: DeckBuildPorts
): Promise<Wanted | BuildRefusal> {
  const swapList = parseSwapList(text);
  if (swapList) return cardsOfSwapList({ ...swapList, locale }, main, ports);
  const pasted = parseTextDecklist(text);
  const parsed = isDeckFormat(main.format)
    ? decklistAsItsFormatReadsIt(pasted, main.format)
    : pasted;
  if (decklistLines(parsed).length === 0 && parsed.errors.length === 0) {
    return { kind: "empty-list" };
  }
  const { list, lookup } = await ports.lookUpList(parsed, locale);
  if (lookup.missingNames.length > 0 || parsed.errors.length > 0) {
    return {
      kind: "unread-lines",
      unknownCards: lookup.missingNames,
      unreadLines: parsed.errors,
    };
  }
  const cards = wantedCards(main.cards, list, lookup);
  return wantedByRule(cards, { main, lookup }, ports);
}

/** The main build with the swaps of a swap list made (3.7). */
async function cardsOfSwapList(
  { swaps, unreadLines, locale }: SwapList & { readonly locale: string },
  main: MainCards,
  ports: DeckBuildPorts
): Promise<Wanted | BuildRefusal> {
  const found = await ports.lookUpList(listToLookUp(swaps), locale);
  const { missingNames: unknownCards } = found.lookup;
  if (unknownCards.length > 0 || unreadLines.length > 0) {
    return { kind: "unread-lines", unknownCards, unreadLines };
  }
  const swapped = swappedCards(main.cards, swaps, found);
  if (swapped.kind !== "swapped") return swapped;
  return wantedByRule(swapped.cards, { main, lookup: found.lookup }, ports);
}

/** The cards of a pasted text, those new to the deck in the printing the player's rule gives. */
async function wantedByRule(
  cards: readonly BuildCard[],
  {
    main,
    lookup,
  }: { readonly main: MainCards; readonly lookup: DecklistLookup },
  { printingsByRule }: DeckBuildPorts
): Promise<Wanted> {
  const names = namesForTheRule(main.cards, cards);
  return {
    kind: "wanted",
    cards:
      names.length > 0
        ? inRuledPrintings(cards, await printingsByRule(main, names))
        : cards,
    printingsNotFound: lookup.fallbacks.map(printedLineText),
  };
}

/** A change as it stands against the main build now. */
export interface StandingChange {
  readonly change: BuildChange;
  readonly kind: BuildChangeKind;
  readonly status: BuildChangeStatus;
  /** The whole card, when the main build did not hold it in that printing. */
  readonly card: BuildCard | null;
}

/** A build, resolved against the main build now (I-55 4.1). */
export interface ResolvedDeckBuild {
  readonly build: BuildSummary;
  readonly mainFingerprint: string;
  readonly deckName: string;
  readonly format: string;
  /** The target of a build that has none of its own. */
  readonly mainTargetBracket: number;
  /** The main build's cards, from which the editor shows an edit before it is saved. */
  readonly main: readonly BuildCard[];
  readonly list: BuildList;
  readonly changes: readonly StandingChange[];
  /** The saved version with the main build last reviewed; null before a review (4.6). */
  readonly reviewedSnapshotId: string | null;
}

/** @returns null when no deck of the player has this build */
export async function readDeckBuild(
  build: PlayerBuild,
  store: DeckBuildStore
): Promise<ResolvedDeckBuild | null> {
  const stored = await store.find(build);
  if (stored === null) return null;
  const { main, summary, changes, reviewedSnapshotId } = stored;
  const cardOf = new Map(changes.map(({ change, card }) => [change, card]));
  const cards = main.cards.map(buildCardOf);
  const { list, statuses } = resolveBuild(
    buildListOf(cards),
    changes.map(({ change }) => change)
  );
  return {
    build: summary,
    mainFingerprint: mainFingerprint(main.cards),
    deckName: main.name,
    format: main.format,
    mainTargetBracket: main.targetBracket,
    main: cards,
    list,
    changes: statuses.map(({ change, status }) => ({
      change,
      kind: buildChangeKind(change),
      status,
      card: cardOf.get(change) ?? null,
    })),
    reviewedSnapshotId,
  };
}

/** Edits of a build's cards, made against the main build of that fingerprint. */
export interface EditBuildCardsRequest {
  readonly build: PlayerBuild;
  readonly edits: readonly BuildEdit[];
  readonly mainFingerprint: string;
}

/**
 * Applies the edits, all of them or none; the main build is only read. Every edit is refused while
 * a change waits for a review (4.4).
 */
export const editBuildCards = (
  { build, edits, mainFingerprint: seen }: EditBuildCardsRequest,
  store: DeckBuildStore
): ReturnType<DeckBuildStore["editCards"]> =>
  store.editCards(build, {
    mainFingerprint: seen,
    edit: (stored) => {
      const first = reviewFirst(stored);
      return first ? { kind: "refused", ...first } : editBuild(stored, edits);
    },
  });
