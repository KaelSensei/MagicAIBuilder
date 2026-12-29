/**
 * Adds a pasted list to a player's wanted list, or says what adding it would do (I-56
 * requirement 1.6).
 *
 * Collection context, application. The browser has read the text and found the cards; here each
 * printing is read again from Scryfall's own answer, and the wishes are gathered again, so nothing
 * of a request is trusted but the ids and the three choices a line can hold.
 *
 * @module collection/wanted/wanted-paste
 */
import { gatherWishes } from "./gather-wishes";
import type { MarkedFinish } from "@/lib/deck/line-printing";
import { WANTED_DEFAULTS, type Strictness } from "./wanted-item";
import type { NewWantedItem, WantedItemStore } from "./wanted-item-store";
import type { NoPrinting, WantedPrintings } from "./wanted-printings";
import { wishKeyOf } from "./wish-key";

/** What a line of the deck text format says of a card; the rest takes `WANTED_DEFAULTS`. */
export interface PastedCardRequest {
  readonly scryfallId: string;
  readonly quantity: number;
  readonly strictness: Exclude<Strictness, "set">;
  readonly finish: "any" | MarkedFinish;
}

/** A paste to add, or only to weigh against the list. */
export interface PasteRequest {
  readonly mode: "preview" | "apply";
  /** In the order they go in, at least one. */
  readonly cards: readonly PastedCardRequest[];
}

/** What a paste came to, or would: each wish by its `wishKeyOf`, in the pasted order. */
export type PasteOutcome =
  | {
      readonly kind: "pasted";
      readonly added: readonly string[];
      /** On the list already, and unchanged. */
      readonly listed: readonly string[];
    }
  /** One printing at least cannot be wanted: nothing was added. */
  | { readonly kind: "refused"; readonly why: NoPrinting };

/** Adds all the wishes the list does not hold, on top and in order, or none at all. */
export type WantedPaste = (
  userId: string,
  request: PasteRequest
) => Promise<PasteOutcome>;

/** What the use case needs. */
export interface WantedPastePorts {
  readonly store: Pick<WantedItemStore, "addAll" | "heldAmong">;
  readonly printings: WantedPrintings;
}

export function makeWantedPaste({
  store,
  printings,
}: WantedPastePorts): WantedPaste {
  /** Each card as an item, or why the first that cannot be one is none. */
  async function readItems(
    cards: readonly PastedCardRequest[]
  ): Promise<readonly NewWantedItem[] | NoPrinting> {
    const readingOf = await printings.read([
      ...new Set(cards.map(({ scryfallId }) => scryfallId)),
    ]);
    const items: NewWantedItem[] = [];
    for (const { scryfallId, quantity, strictness, finish } of cards) {
      const reading = readingOf(scryfallId);
      if (!("printing" in reading)) return reading.facts.state;
      items.push({
        ...WANTED_DEFAULTS,
        ...reading.printing,
        quantity,
        strictness,
        finish,
        source: "manual",
      });
    }
    return items;
  }

  return async (userId, { mode, cards }) => {
    const items = await readItems(cards);
    if (typeof items === "string") return { kind: "refused", why: items };

    const wishes = gatherWishes(items).map(({ wish }) => wish);
    const keys = wishes.map(wishKeyOf);
    const isNew = await newAmong(userId, mode, wishes);
    return {
      kind: "pasted",
      added: keys.filter(isNew),
      listed: keys.filter((key) => !isNew(key)),
    };
  };

  /** Tells the wishes the list did not hold; those are on it once a paste is applied. */
  async function newAmong(
    userId: string,
    mode: PasteRequest["mode"],
    wishes: readonly NewWantedItem[]
  ): Promise<(wishKey: string) => boolean> {
    if (mode === "apply") {
      const added = await store.addAll(userId, wishes);
      return (key) => added.has(key);
    }
    const held = await store.heldAmong(userId, wishes.map(wishKeyOf));
    return (key) => !held.has(key);
  }
}
