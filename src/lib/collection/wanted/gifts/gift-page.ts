/**
 * What the holder of a gift link sees (I-56 requirements 3.2 to 3.6): the cards open to gifts, said
 * so that somebody who does not play can buy them.
 *
 * Collection context, application. The link is the only credential, so what comes out is written
 * field by field: nothing of the owner, of their decks or of the stored row goes along with it.
 *
 * @module collection/wanted/gifts/gift-page
 */
import { priceOfFinish } from "@/lib/collection/wanted/printing-facts";
import {
  PRIORITIES,
  type CardFinish,
  type MinCondition,
  type Priority,
  type Strictness,
  type WantedFinish,
  type WantedItem,
  type WantedLanguage,
} from "@/lib/collection/wanted/wanted-item";
import type {
  PrintingRead,
  WantedPrintings,
} from "@/lib/collection/wanted/wanted-printings";
import { isShareToken } from "@/lib/share-link";
import type { GiftItems, PriorityCounts, PrioritySlice } from "./gift-items";
import { giftRef } from "./gift-ref";
import type { GiftSettingsStore, SharedWishlist } from "./gift-settings-store";

/** Cards shown at once: one request to Scryfall describes them all (75 at most). */
export const GIFTS_PER_PAGE = 50;

/** An estimate for one copy of the version pictured. */
export interface GiftPrice {
  readonly finish: CardFinish;
  readonly usd: number;
  /** When it was read from Scryfall, ISO 8601. */
  readonly readAt: string;
}

/** A card open to gifts, as a stranger may read it. */
export interface Gift {
  /** How a giver names the card when they reserve it (`giftRef`); worth nothing on another page. */
  readonly ref: string;
  readonly cardName: string;
  /** Which versions would do: any, any of the set, or only the one pictured. */
  readonly version: Strictness;
  /** The set and number of the version pictured; the set's code when its name is not known. */
  readonly setName: string;
  readonly collectorNumber: string;
  readonly finish: WantedFinish;
  readonly language: WantedLanguage;
  readonly minCondition: MinCondition;
  readonly priority: Priority;
  readonly copies: number;
  /** Null when the catalogue does not describe the version. */
  readonly imageUri: string | null;
  /** Null when no price is known, and on a page without prices. */
  readonly price: GiftPrice | null;
}

/** Part of the page a gift link opens. */
export interface GiftPage {
  readonly gifts: readonly Gift[];
  /** The cards of the whole page, those not shown here included. */
  readonly total: number;
  readonly page: number;
  readonly pageCount: number;
  /** False when the owner chose to give no price. */
  readonly showPrices: boolean;
}

/** What the use case needs. */
export interface GiftPagePorts {
  readonly settings: Pick<GiftSettingsStore, "behind">;
  readonly items: GiftItems;
  readonly printings: WantedPrintings;
}

/**
 * Reads the page on every call, so that a link turned off or replaced opens nothing from then on.
 *
 * @param token - from the address, unchecked
 * @param page - from 1; one past the end gives the last
 * @returns null for a link that opens nothing, whatever the reason
 */
export type ReadGiftPage = (
  token: string,
  page: number
) => Promise<GiftPage | null>;

/**
 * What to read of each priority for a run of the page, which goes from the most wanted to the least.
 *
 * @param skip - the gifts before the run
 */
function slicesOf(
  counts: PriorityCounts,
  { skip, take }: Pick<PrioritySlice, "skip" | "take">
): readonly PrioritySlice[] {
  const slices: PrioritySlice[] = [];
  let before = 0;
  for (const priority of PRIORITIES) {
    const from = Math.max(skip - before, 0);
    const to = Math.min(skip + take - before, counts[priority]);
    if (to > from) slices.push({ priority, skip: from, take: to - from });
    before += counts[priority];
  }
  return slices;
}

function giftOf(
  item: WantedItem,
  { facts }: PrintingRead,
  { showPrices, token }: Pick<SharedWishlist, "showPrices"> & { token: string }
): Gift {
  const known = facts.state === "served" ? facts : null;
  const price =
    known && showPrices ? priceOfFinish(known.prices, item.finish) : null;
  return {
    ref: giftRef(token, item.id),
    cardName: item.cardName,
    version: item.strictness,
    setName: known?.setName || item.setCode.toUpperCase(),
    collectorNumber: item.collectorNumber,
    finish: item.finish,
    language: item.language,
    minCondition: item.minCondition,
    priority: item.priority,
    copies: item.quantity,
    imageUri: known?.imageUri ?? null,
    price: known && price && { ...price, readAt: known.pricedAt },
  };
}

export function makeGiftPage(ports: GiftPagePorts): ReadGiftPage {
  const { settings, items, printings } = ports;
  return async (token, asked) => {
    const list = isShareToken(token) ? await settings.behind(token) : null;
    if (!list) return null;
    const { ownerId, showPrices } = list;

    const counts = await items.counts(ownerId);
    const total = PRIORITIES.reduce((sum, word) => sum + counts[word], 0);
    const pageCount = Math.max(1, Math.ceil(total / GIFTS_PER_PAGE));
    const page = Math.min(asked, pageCount);
    const run = { skip: (page - 1) * GIFTS_PER_PAGE, take: GIFTS_PER_PAGE };
    const parts = await Promise.all(
      slicesOf(counts, run).map((slice) => items.read(ownerId, slice))
    );
    const shown = parts.flat();

    const readingOf = await printings.read(
      shown.map(({ scryfallId }) => scryfallId)
    );
    return {
      gifts: shown.map((item) =>
        giftOf(item, readingOf(item.scryfallId), { showPrices, token })
      ),
      total,
      page,
      pageCount,
      showPrices,
    };
  };
}
