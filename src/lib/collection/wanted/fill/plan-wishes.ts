/**
 * What the acquisition plan misses, as wishes for the wanted list (I-56 requirement 2.1).
 *
 * Collection context, domain, pure. The plan counts printings by their Scryfall id, which each
 * language of a printing has its own of; a wish is a set and a number (`wish-key.ts`). So several
 * lines of the plan may be one wish, whose copies add up.
 *
 * @module collection/wanted/fill/plan-wishes
 */
import type { AcquisitionMode } from "@/lib/collection/acquisition-intent";
import type {
  AcquisitionDeckRequirement,
  AcquisitionDeferral,
  AcquisitionPlanItem,
} from "@/lib/collection/acquisition-plan";
import {
  MAX_WANTED_QUANTITY,
  WANTED_DEFAULTS,
  type WantedPrinting,
} from "@/lib/collection/wanted/wanted-item";
import type { NewWantedItem } from "@/lib/collection/wanted/wanted-item-store";
import { wishKeyOf } from "@/lib/collection/wanted/wish-key";

/** A line of the plan, with the printing it is of. */
export interface PrintedPlanItem {
  readonly item: AcquisitionPlanItem;
  readonly printing: WantedPrinting;
}

/** Why a card is wanted, and how many copies of it. */
export interface PlanNeed {
  /**
   * The copies to buy now or later. Those the player proxies are left out, unless every copy that is
   * missing is one: then it is those, for a player who wants the card after all.
   */
  readonly quantity: number;
  /** Whether the decks miss more copies than one item asks for. */
  readonly isCut: boolean;
  /** Whether the player proxies every copy that is missing. */
  readonly isProxied: boolean;
  readonly owned: number;
  readonly decks: readonly AcquisitionDeckRequirement[];
  /** What the player chose for a deck, where they did. */
  readonly deferred: readonly AcquisitionDeferral[];
}

/** An item the plan would put on the list. */
export interface PlanWish {
  readonly wish: NewWantedItem;
  readonly need: PlanNeed;
}

const sum = (numbers: readonly number[]) =>
  numbers.reduce((total, number) => total + number, 0);

const deferredAs = (
  { deferred }: AcquisitionPlanItem,
  mode: AcquisitionMode
): number =>
  sum(
    deferred
      .filter((share) => share.mode === mode)
      .map(({ quantity }) => quantity)
  );

/** @returns whether the player proxies every copy of a line that is missing */
export const isAllProxied = (item: AcquisitionPlanItem): boolean =>
  item.acquireQuantity + deferredAs(item, "buy_later") === 0;

/** Adds up the shares one deck has in several lines. */
function byDeck<
  Share extends {
    readonly id: string;
    readonly quantity: number;
    readonly mode?: AcquisitionMode;
  },
>(shares: readonly Share[]): readonly Share[] {
  const merged = new Map<string, Share>();
  for (const share of shares) {
    const key = `${share.id} ${share.mode}`;
    const quantity = share.quantity + (merged.get(key)?.quantity ?? 0);
    merged.set(key, { ...share, quantity });
  }
  return [...merged.values()];
}

function needOf(items: readonly AcquisitionPlanItem[]): PlanNeed {
  const toBuy = sum(
    items.map((item) => item.acquireQuantity + deferredAs(item, "buy_later"))
  );
  const missing =
    toBuy || sum(items.map((item) => deferredAs(item, "proxy_now")));
  return {
    quantity: Math.min(missing, MAX_WANTED_QUANTITY),
    isCut: missing > MAX_WANTED_QUANTITY,
    isProxied: toBuy === 0,
    owned: sum(items.map(({ ownedQuantity }) => ownedQuantity)),
    decks: byDeck(items.flatMap(({ decks }) => decks)),
    deferred: byDeck(items.flatMap(({ deferred }) => deferred)),
  };
}

/** @returns one wish for each printing, in the order they first appear in */
export function planWishes(
  printed: readonly PrintedPlanItem[]
): readonly PlanWish[] {
  const asked = printed.map(({ item, printing }) => {
    // The deck names a printing, so the plan asks for that one (requirement 2.2).
    const wish: NewWantedItem = {
      ...WANTED_DEFAULTS,
      ...printing,
      strictness: "exact",
      source: "plan",
    };
    return { item, wish, key: wishKeyOf(wish) };
  });
  return [...Map.groupBy(asked, ({ key }) => key).values()].map((same) => {
    const need = needOf(same.map(({ item }) => item));
    return { wish: { ...same[0].wish, quantity: need.quantity }, need };
  });
}
