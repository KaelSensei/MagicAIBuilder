/**
 * The printing catalog the browser uses: Scryfall's `/cards/collection`, 75
 * cards a request, through the tab's paced queue (2 requests a second,
 * `scryfall/request-queue.ts`).
 *
 * Collection context, infrastructure, browser side. It is the source the deck
 * import uses: the app stores no card table yet (the daily bulk files of I-67
 * are read but not loaded), and its 24-hour card cache holds only cards someone
 * has just looked at. Asking from the browser keeps each player on their own
 * Scryfall limit instead of the server's one line.
 *
 * @module collection/import/scryfall-printing-catalog
 */
import { getCardCollection } from "@/lib/scryfall/client";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { getCardImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import { rateLimitWaitMs } from "@/lib/scryfall/rate-limit-wait";
import type {
  ScryfallCard,
  ScryfallCollectionIdentifier,
} from "@/lib/scryfall/types";
import type {
  CatalogPrinting,
  PrintingAsk,
  PrintingCatalog,
} from "./printing-catalog";

/** A 20,000-row file takes some 270 requests: one refusal must not lose them all. */
const MAX_WAITS = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param wait - how a rate limit is waited out; a real timer unless a test says otherwise
 * @returns a catalog that waits for Scryfall's rate limit to end and asks
 *   again, three times at most, and rejects on any other failure
 */
export function scryfallPrintingCatalog(
  wait: (ms: number) => Promise<void> = sleep
): PrintingCatalog {
  const ask = async (
    identifiers: ScryfallCollectionIdentifier[],
    waitsLeft: number
  ): Promise<readonly CatalogPrinting[]> => {
    try {
      const { data } = await getCardCollection(identifiers);
      return data.filter(isScryfallCard).map(printingOf);
    } catch (error) {
      const waitMs = rateLimitWaitMs(error, Date.now());
      if (waitMs === null || waitsLeft === 0) throw error;
      await wait(waitMs);
      return ask(identifiers, waitsLeft - 1);
    }
  };
  return { find: (asks) => ask(asks.map(identifierOf), MAX_WAITS) };
}

function identifierOf(ask: PrintingAsk): ScryfallCollectionIdentifier {
  if ("scryfallId" in ask) return { id: ask.scryfallId };
  if ("name" in ask) return { name: ask.name };
  return { set: ask.setCode, collector_number: ask.collectorNumber };
}

function printingOf(card: ScryfallCard): CatalogPrinting {
  return {
    scryfallId: card.id,
    setCode: (card.set ?? "").toLowerCase(),
    setName: card.set_name ?? card.set ?? "",
    collectorNumber: card.collector_number ?? "",
    name: card.name,
    otherNames: card.printed_name ? [card.printed_name] : [],
    price: priceUsdOf(card),
    imageUri: getCardImageUri(card, "grid"),
  };
}
