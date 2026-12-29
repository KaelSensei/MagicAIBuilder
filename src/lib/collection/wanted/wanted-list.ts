/**
 * What a player does with their wanted list (I-56 slice 1): read it, add a card or a pasted list,
 * change an item, move it, remove it, and take the list out as text.
 *
 * Collection context, application. The list is its owner's alone: every use case takes the signed-in
 * player's id, and there is no way in for anyone else. Not responsible for the shape of a request
 * (`wanted-request-schemas.ts`).
 *
 * @module collection/wanted/wanted-list
 */
import type { PrintingFacts } from "./printing-facts";
import type {
  WantedFields,
  WantedItem,
  WantedPrinting,
  WantedSource,
} from "./wanted-item";
import type { WantedItemStore } from "./wanted-item-store";
import { makeWantedPaste, type WantedPaste } from "./wanted-paste";
import type {
  NoPrinting,
  PrintingRead,
  WantedPrintings,
} from "./wanted-printings";
import { wantedListText } from "./wanted-text";

/** Items read at once: one request to Scryfall describes them all (75 at most). */
export const WANTED_PAGE_SIZE = 50;

/** How often a change is made again when others keep changing the same item. */
const MAX_CHANGE_ATTEMPTS = 5;

/** An item, with what the catalogue says of its printing now. */
export interface WantedRow {
  readonly item: WantedItem;
  readonly facts: PrintingFacts;
}

/** Part of the list, in the owner's order. */
export interface WantedRows {
  readonly rows: readonly WantedRow[];
  readonly total: number;
  /** Where the next part starts, for `read`; null at the end. */
  readonly next: number | null;
}

/** What the player asks for. */
export interface WantedCardRequest extends WantedFields {
  readonly scryfallId: string;
  /** The item it goes right after, for one put back. Left out, or once that one has left: first. */
  readonly after?: string | null;
  /** Where the item came from, for one put back. Left out: the player. */
  readonly source?: WantedSource;
}

/** What the player changes of an item: what is left out stays as it is stored. */
export interface WantedItemChange {
  /** Another printing of the same card. */
  readonly scryfallId?: string;
  readonly fields: Partial<WantedFields>;
}

/** What adding came to. */
export type AddOutcome =
  | { readonly kind: "added"; readonly row: WantedRow }
  /** The list already holds this wish, and did not change. */
  | { readonly kind: "listed"; readonly item: WantedItem }
  | { readonly kind: "refused"; readonly why: NoPrinting };

/** What a change came to. */
export type ChangeOutcome =
  | {
      readonly kind: "changed";
      readonly item: WantedItem;
      /** The facts of the new printing; null when the printing did not change. */
      readonly facts: PrintingFacts | null;
    }
  | {
      readonly kind: "refused";
      readonly why: NoPrinting | "notFound" | "sameWish" | "otherCard" | "busy";
    };

/** The use cases. */
export interface WantedList {
  readonly read: (userId: string, after: number | null) => Promise<WantedRows>;
  readonly add: (
    userId: string,
    request: WantedCardRequest
  ) => Promise<AddOutcome>;
  readonly paste: WantedPaste;
  /** @returns the whole list in the deck text format, "" for an empty one */
  readonly text: (userId: string) => Promise<string>;
  /** Two changes at once to different fields are both kept; to the same field, the last one is. */
  readonly change: (
    userId: string,
    id: string,
    change: WantedItemChange
  ) => Promise<ChangeOutcome>;
  /** @returns false when the list does not hold both items: nothing moved */
  readonly place: WantedItemStore["place"];
  /** Removes an item, and does nothing for one the list does not hold. */
  readonly remove: WantedItemStore["remove"];
}

/** What the use cases need. */
export interface WantedListPorts {
  readonly store: WantedItemStore;
  readonly printings: WantedPrintings;
}

/** A printing read, and served. */
type ServedPrinting = Extract<
  PrintingRead,
  { readonly printing: WantedPrinting }
>;

async function readPrinting(
  printings: WantedPrintings,
  id: string
): Promise<ServedPrinting | NoPrinting> {
  const reading = (await printings.read([id]))(id);
  return "printing" in reading ? reading : reading.facts.state;
}

export function makeWantedList(ports: WantedListPorts): WantedList {
  const { store, printings } = ports;
  /**
   * Writes against the item as it is now, again when another write came first. What the player edited
   * is theirs from then on: the plan no longer changes it.
   */
  async function write(
    { userId, id }: { readonly userId: string; readonly id: string },
    changes: Partial<WantedFields & WantedPrinting>,
    attemptsLeft = MAX_CHANGE_ATTEMPTS
  ): Promise<WantedItem | "notFound" | "sameWish" | "busy"> {
    if (attemptsLeft === 0) return "busy";
    const held = await store.find(userId, id);
    if (held === null) return "notFound";
    const next = { ...held.item, ...changes, source: "manual" } as const;
    const outcome = await store.change(
      userId,
      { id, version: held.version },
      next
    );
    if (outcome === "stale") {
      return write({ userId, id }, changes, attemptsLeft - 1);
    }
    return outcome === "changed" ? next : outcome;
  }

  return {
    async read(userId, after) {
      const { items, total, hasMore } = await store.page(userId, {
        after,
        limit: WANTED_PAGE_SIZE,
      });
      const readingOf = await printings.read(
        items.map(({ scryfallId }) => scryfallId)
      );
      return {
        rows: items.map((item) => ({
          item,
          facts: readingOf(item.scryfallId).facts,
        })),
        total,
        next: hasMore ? (items.at(-1)?.position ?? null) : null,
      };
    },

    async add(
      userId,
      { scryfallId, after = null, source = "manual", ...fields }
    ) {
      const read = await readPrinting(printings, scryfallId);
      if (typeof read === "string") return { kind: "refused", why: read };
      const { kind, item } = await store.add(
        userId,
        { ...read.printing, ...fields, source },
        after
      );
      return kind === "listed"
        ? { kind, item }
        : { kind, row: { item, facts: read.facts } };
    },

    paste: makeWantedPaste(ports),
    text: async (userId) => wantedListText(await store.all(userId)),

    async change(userId, id, { scryfallId, fields }) {
      // Asked first: somebody else's item must not tell which card it is, nor cost a request.
      const held = await store.find(userId, id);
      if (held === null) return { kind: "refused", why: "notFound" };

      const read =
        scryfallId === undefined
          ? null
          : await readPrinting(printings, scryfallId);
      if (typeof read === "string") return { kind: "refused", why: read };
      if (read !== null && read.printing.oracleId !== held.item.oracleId) {
        return { kind: "refused", why: "otherCard" };
      }
      const written = await write(
        { userId, id },
        { ...fields, ...read?.printing }
      );
      return typeof written === "string"
        ? { kind: "refused", why: written }
        : { kind: "changed", item: written, facts: read?.facts ?? null };
    },

    place: store.place,
    remove: store.remove,
  };
}
