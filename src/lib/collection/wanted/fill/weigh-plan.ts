/**
 * What the plan would change of a wanted list (I-56 requirements 2.1 and 2.2).
 *
 * Collection context, domain, pure. Only an item the plan wrote and the player has not edited follows
 * the plan. A wish the player made, or an item they edited, is never changed, removed or doubled.
 *
 * @module collection/wanted/fill/weigh-plan
 */
import {
  versionOf,
  type WantedItem,
  type Wish,
} from "@/lib/collection/wanted/wanted-item";
import type {
  HeldWantedItem,
  NewWantedItem,
} from "@/lib/collection/wanted/wanted-item-store";
import { wishKeyOf } from "@/lib/collection/wanted/wish-key";
import type { PlanNeed, PlanWish } from "./plan-wishes";

/** One change the plan makes to the list, once the player confirms it. */
export type PlanChange =
  | {
      readonly kind: "add";
      readonly wish: NewWantedItem;
      readonly need: PlanNeed;
    }
  /** The item asks for the copies of `need` from then on. */
  | {
      readonly kind: "recount";
      readonly held: HeldWantedItem;
      readonly need: PlanNeed;
    }
  /** Without a `need`, no deck misses the card; with one, the player proxies it. */
  | {
      readonly kind: "remove";
      readonly held: HeldWantedItem;
      readonly need: PlanNeed | null;
    };

/** A card the plan misses and the list asks for already. */
export interface ListedNeed {
  readonly item: WantedItem;
  readonly need: PlanNeed;
}

/** The plan against the list. */
export interface PlanWeighing {
  /** Changes to items first, then removals, then the cards to add, the proxied ones last. */
  readonly changes: readonly PlanChange[];
  readonly listed: readonly ListedNeed[];
}

/** What is weighed. */
export interface PlanAndList {
  readonly wishes: readonly PlanWish[];
  readonly held: readonly HeldWantedItem[];
  /** Whether every deck was counted. If not, the need is only a part, and nothing is lowered. */
  readonly isWholePlan: boolean;
}

/** Whether an item accepts the printing the plan names of its card, whatever its finish. */
function accepts(item: WantedItem, wish: Wish): boolean {
  const version = versionOf(item);
  switch (version.kind) {
    case "anyPrinting":
      return true;
    case "set":
      return version.setCode === wish.setCode;
    case "exact":
      return (
        version.setCode === wish.setCode &&
        version.collectorNumber === wish.collectorNumber
      );
    default: {
      const unhandled: never = version;
      return unhandled;
    }
  }
}

/** What the plan says of its own item; null when it asks for nothing else. */
function changeOf(
  held: HeldWantedItem,
  need: PlanNeed,
  isWholePlan: boolean
): PlanChange | null {
  const now = held.item.quantity;
  if (need.isProxied) {
    return isWholePlan ? { kind: "remove", held, need } : null;
  }
  const follows = isWholePlan ? need.quantity !== now : need.quantity > now;
  return follows ? { kind: "recount", held, need } : null;
}

export function weighPlan({
  wishes,
  held,
  isWholePlan,
}: PlanAndList): PlanWeighing {
  const ofPlan = new Map(
    held
      .filter(({ item }) => item.source === "plan")
      .map((mine) => [wishKeyOf(mine.item), mine])
  );
  const byCard = Map.groupBy(
    held.map(({ item }) => item),
    ({ oracleId }) => oracleId
  );
  const changes: PlanChange[] = [];
  const listed: ListedNeed[] = [];

  for (const { wish, need } of wishes) {
    const key = wishKeyOf(wish);
    const mine = ofPlan.get(key);
    ofPlan.delete(key);
    const item =
      mine?.item ??
      byCard.get(wish.oracleId)?.find((other) => accepts(other, wish));
    if (!item) {
      changes.push({ kind: "add", wish, need });
      continue;
    }
    const change = mine && changeOf(mine, need, isWholePlan);
    if (change) changes.push(change);
    else listed.push({ item, need });
  }
  if (isWholePlan) {
    for (const mine of ofPlan.values()) {
      changes.push({ kind: "remove", held: mine, need: null });
    }
  }
  return {
    changes: changes.toSorted((a, b) => rankOf(a) - rankOf(b)),
    listed,
  };
}

function rankOf(change: PlanChange): number {
  switch (change.kind) {
    case "recount":
      return 0;
    case "remove":
      return 1;
    case "add":
      return change.need.isProxied ? 3 : 2;
    default: {
      const unhandled: never = change;
      return unhandled;
    }
  }
}
