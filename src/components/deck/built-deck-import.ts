/**
 * Writes the cards and commander of an AI build into a deck the store already created.
 *
 * Deck building context. The AI deck wizard streams a decklist of names; these helpers look the
 * names up on Scryfall and add the cards to the deck through the deck store, one at a time.
 *
 * The store writes into its active deck, not into a deck named by id, so every write first asks
 * the caller whether it may still write (`mayWrite`). Once it may not, nothing more is written and
 * nothing more is looked up: the deck already created keeps what it received (I-02, #1984's QA).
 *
 * @module deck/built-deck-import
 */
import { forEachSequential } from "@/lib/async/sequential";
import { getCardByNameFuzzy, getCardCollection } from "@/lib/scryfall/client";
import { logger } from "@/lib/logger";
import type { PrintingsByRule } from "@/components/deck/deck-import";
import type { BuildCard } from "@/hooks/useAIDeckBuild";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type {
  DeckCardAddOptions,
  DeckCardAddOutcome,
  DeckStore,
} from "@/lib/deck/store";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import type { CardCategory, DeckCard } from "@/lib/deck/types";

/** Max cards per Scryfall collection lookup request */
const BATCH_SIZE = 75;

/** Where an import seats its commander: the parts of {@link ImportTarget} it needs. */
export interface CommanderTarget extends Pick<
  ImportTarget,
  "printingsByRule" | "mayWrite"
> {
  readonly setCommander: DeckStore["setCommander"];
}

/**
 * Tries to resolve a commander name and set it, in the printing the player's rule gives (I-57
 * slice 5) — non-fatal if it fails.
 *
 * `mayWrite` is asked before the lookup and again before the commander is seated: the lookups can
 * take seconds, and the store seats it on whichever deck is active by then.
 */
export async function tryResolveCommander(
  commanderName: string,
  { setCommander, printingsByRule, mayWrite }: CommanderTarget
): Promise<void> {
  if (!mayWrite()) return;
  try {
    const card = await getCardByNameFuzzy(commanderName);
    const { byName } = await printingsByRule([card.name]);
    if (mayWrite()) {
      await setCommander(card, byName.get(card.name) ?? "as-found");
    }
  } catch {
    // Non-fatal — commander name might not resolve exactly
  }
}

const DECK_CATEGORIES: ReadonlySet<string> = new Set<CardCategory>([
  "commander",
  "companion",
  "creature",
  "instant",
  "sorcery",
  "artifact",
  "enchantment",
  "planeswalker",
  "land",
  "ramp",
  "draw",
  "removal",
  "boardWipe",
  "winCondition",
  "protection",
  "other",
]);

/** Narrows an AI-provided category string without casting; unknown values fall back to Scryfall. */
function isDeckCategory(value: string | undefined): value is CardCategory {
  return value !== undefined && DECK_CATEGORIES.has(value);
}

/** One decklist entry, collapsed by name so quantities survive the import. */
export interface ImportEntry {
  readonly name: string;
  readonly category: string;
  readonly quantity: number;
}

/**
 * Collapses the streamed cards by name, summing quantities.
 *
 * The previous version deduplicated with a Set and hardcoded `quantity: 1`,
 * which silently dropped every extra copy — a 99-card list arrived as ~65 cards
 * because the basic lands collapsed into singletons.
 */
export function collapseEntries(
  cards: readonly BuildCard[]
): readonly ImportEntry[] {
  const byName = new Map<string, ImportEntry>();
  for (const card of cards) {
    const existing = byName.get(card.name);
    byName.set(card.name, {
      name: card.name,
      category: existing?.category ?? card.category,
      quantity: (existing?.quantity ?? 0) + card.quantity,
    });
  }
  return [...byName.values()];
}

/** What an import wrote into the deck, and what it did not. */
export interface CardImportReport {
  /**
   * Copies the store's `addDeckCard` took, each while the caller still allowed the write. A copy
   * the deck had no room for (`not-sent`) is counted here too: the format allows no more of it
   * (CR 903.5b), so it is not a card left to add by hand.
   */
  readonly copiesAdded: number;
  /**
   * Copies left unwritten: all of a batch whose lookup failed, or that was never looked up because
   * the import could no longer write; the copies of the cards Scryfall found but the save did not
   * reach; the copies of a card the server refused (I-01 slice 5). Zero when every batch went
   * through; a name Scryfall does not know is never counted once Scryfall answered, it was never a
   * card to add.
   */
  readonly copiesNotAdded: number;
}

/**
 * How the import asks the store to add each card: quietly, since the wizard reports a refused copy
 * once, in its unfinished-deck notice, instead of a toast per card (I-01 slice 5).
 */
const QUIET_ADD: DeckCardAddOptions = { quiet: true };

/** The copies a batch of entries asks for. */
function copiesOf(batch: readonly ImportEntry[]): number {
  return batch.reduce((sum, entry) => sum + entry.quantity, 0);
}

/** Where an import writes its cards, who hears of its progress, and whether it may still write. */
export interface ImportTarget {
  /** The deck store's `addDeckCard`: adds one card to the store's active deck, and says how it went. */
  readonly addDeckCard: (
    card: DeckCard,
    options: DeckCardAddOptions
  ) => Promise<DeckCardAddOutcome>;
  /** The printings the player's saved rule gives, asked for each batch at once (I-57 slice 5). */
  readonly printingsByRule: PrintingsByRule;
  /** Told the copies written so far, after each card. */
  readonly onProgress: (imported: number) => void;
  /**
   * Asked before each batch's lookup and before each card is written. Once it answers false it must
   * keep doing so: the import writes nothing more, and counts every copy left as not added.
   */
  readonly mayWrite: () => boolean;
}

/**
 * Fetches and imports cards from Scryfall in batches of BATCH_SIZE.
 *
 * A batch whose lookup or save fails is logged and skipped, so the import never throws; its copies
 * are counted in the report, so the wizard can tell the player the deck is not complete (I-02).
 * A card the server refuses is counted the same way, and its batch goes on (I-01 slice 5). Once
 * `mayWrite` answers false, the import stops writing and looking up, and counts the rest.
 */
export async function importCardsInBatches(
  entries: readonly ImportEntry[],
  { addDeckCard, printingsByRule, onProgress, mayWrite }: ImportTarget
): Promise<CardImportReport> {
  const byName = new Map(entries.map((e) => [e.name, e]));
  // A card Scryfall renamed (a double-faced card's full name) is not in `byName`: one copy.
  const copiesAskedFor = (sc: ScryfallCard): number =>
    byName.get(sc.name)?.quantity ?? 1;
  let imported = 0;
  let copiesNotAdded = 0;

  const offsets = Array.from(
    { length: Math.ceil(entries.length / BATCH_SIZE) },
    (_, index) => index * BATCH_SIZE
  );
  await forEachSequential(offsets, async (i) => {
    const batch = entries.slice(i, i + BATCH_SIZE);
    // Until Scryfall answers, every copy the batch asks for is left to add. Once it has, only the
    // copies of the cards it found are: a name it does not know was never a card to add.
    let copiesLeft = copiesOf(batch);
    if (!mayWrite()) {
      copiesNotAdded += copiesLeft;
      return;
    }
    try {
      const result = await getCardCollection(
        batch.map((entry) => ({ name: entry.name }))
      );
      copiesLeft = result.data.reduce((sum, sc) => sum + copiesAskedFor(sc), 0);
      const { byName: ruled } = await printingsByRule(
        result.data.map(({ name }) => name)
      );
      await forEachSequential(result.data, async (sc) => {
        if (!mayWrite()) return;
        const entry = byName.get(sc.name);
        const row = makeDeckCard(sc);
        const deckCard: DeckCard = {
          ...row,
          category: isDeckCategory(entry?.category)
            ? entry.category
            : row.category,
          quantity: copiesAskedFor(sc),
        };
        const outcome = await addDeckCard(deckCard, {
          ...QUIET_ADD,
          printing: ruled.get(sc.name),
        });
        // The server refused it, so its copies stay among those left to add.
        if (outcome === "refused") return;
        copiesLeft -= deckCard.quantity;
        imported += deckCard.quantity;
        onProgress(imported);
      });
    } catch (err) {
      logger.error("Batch import error", "DeckWizard", err);
    }
    // Zero once every card Scryfall found was written.
    copiesNotAdded += copiesLeft;
  });
  return { copiesAdded: imported, copiesNotAdded };
}
