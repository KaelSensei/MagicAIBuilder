"use client";
/**
 * The wanted list of the page: what it shows, and the player's writes to it (I-56 slice 1).
 *
 * Collection context, client. Writes are sent one after the other in the order they were made, so a
 * card moved three times in a row ends where the player left it. A move shows at once, and the list
 * is read again when one is refused; any other write shows once it is saved.
 *
 * @module hooks/useWantedList
 */
import { useCallback, useMemo, useRef, useState } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  WantedCardRequest,
  WantedItemChange,
} from "@/lib/collection/wanted/wanted-list";
import type { PastedCardRequest } from "@/lib/collection/wanted/wanted-paste";
import {
  addWanted,
  changeWanted,
  fetchWantedRows,
  placeWanted,
  removeWanted,
  WantedListUnread,
  type WantedAdded,
  type WantedChanged,
  type WantedRefusal,
  type WantedRefused,
} from "@/lib/collection/wanted/wanted-list-requests";
import {
  lastRemoved,
  moved,
  withAdded,
  withChanged,
  withoutRemoved,
  withPart,
  withRemoved,
  withRestored,
  type Direction,
  type WantedListView,
} from "@/lib/collection/wanted/wanted-list-view";
import {
  pasteWanted,
  type WantedPasted,
} from "@/lib/collection/wanted/wanted-text-requests";

const WANTED_LIST_KEY = ["wanted-list"] as const;

/** Changes what the page shows, if it shows a list. */
function show(
  client: QueryClient,
  change: (view: WantedListView) => WantedListView
): void {
  client.setQueryData<WantedListView>(
    WANTED_LIST_KEY,
    (view) => view && change(view)
  );
}

/** The writes to one list, which the page's rows and dialogs call. */
export interface WantedListWrites {
  readonly add: (
    request: Omit<WantedCardRequest, "after">
  ) => Promise<WantedAdded | WantedRefused>;
  /** Adds a pasted list, all or none of it, then reads the list again from its top. */
  readonly paste: (
    cards: readonly PastedCardRequest[]
  ) => Promise<WantedPasted | WantedRefused>;
  /**
   * Runs another write of many cards in its turn, then reads the list again from its top. Its code
   * is the caller's, loaded with the dialog that needs it.
   */
  readonly many: <Answer extends { readonly kind: string }>(
    write: () => Promise<Answer | WantedRefused>
  ) => Promise<Answer | WantedRefused>;
  readonly change: (
    id: string,
    change: WantedItemChange
  ) => Promise<WantedChanged | WantedRefused>;
  /**
   * Moves an item one place, at once.
   *
   * @returns its new place, null at an end; and `saved`, which gives why it was refused, or null
   */
  readonly move: (
    id: string,
    direction: Direction
  ) => {
    readonly place: number;
    readonly saved: Promise<WantedRefusal | null>;
  } | null;
  /** @returns why the item was not removed, or null */
  readonly remove: (id: string) => Promise<WantedRefusal | null>;
  /** Puts the card last removed back. `listed`: the list holds the same wish again already. */
  readonly restore: () => Promise<WantedAdded | WantedRefused>;
}

async function writeMany<Answer extends { readonly kind: string }>(
  client: QueryClient,
  write: () => Promise<Answer | WantedRefused>
): Promise<Answer | WantedRefused> {
  const outcome = await write();
  // Without an answer, only the list itself tells whether the cards are on it.
  const isUnchanged = "why" in outcome && outcome.why !== "failed";
  if (!isUnchanged) {
    await client.invalidateQueries({ queryKey: WANTED_LIST_KEY });
  }
  return outcome;
}

function useWantedListWrites(): WantedListWrites {
  const client = useQueryClient();
  const lastWrite = useRef<Promise<unknown>>(Promise.resolve());

  return useMemo(() => {
    /** Runs a write after those before it. None of them rejects. */
    const inOrder = <Answer>(write: () => Promise<Answer>): Promise<Answer> => {
      const answer = lastWrite.current.then(write);
      lastWrite.current = answer;
      return answer;
    };

    return {
      add: (request) =>
        inOrder(async () => {
          const outcome = await addWanted(request);
          if (outcome.kind === "added") {
            show(client, (view) => withAdded(view, outcome.row));
          }
          return outcome;
        }),

      paste: (cards) =>
        inOrder(() =>
          writeMany(client, () => pasteWanted({ mode: "apply", cards }))
        ),

      many: (write) => inOrder(() => writeMany(client, write)),

      change: (id, change) =>
        inOrder(async () => {
          const outcome = await changeWanted(id, change);
          if (outcome.kind === "changed") {
            show(client, (view) => withChanged(view, outcome));
          }
          return outcome;
        }),

      move(id, direction) {
        const view = client.getQueryData<WantedListView>(WANTED_LIST_KEY);
        const move = view && moved(view, id, direction);
        if (!move) return null;
        client.setQueryData(WANTED_LIST_KEY, move.view);
        const saved = inOrder(async () => {
          const outcome = await placeWanted(id, move.after);
          if (outcome.kind === "done") return null;
          void client.invalidateQueries({ queryKey: WANTED_LIST_KEY });
          return outcome.why;
        });
        return { place: move.place, saved };
      },

      remove: (id) =>
        inOrder(async () => {
          const outcome = await removeWanted(id);
          if (outcome.kind === "refused") return outcome.why;
          show(client, (view) => withRemoved(view, id));
          return null;
        }),

      restore: () =>
        inOrder(async () => {
          const view = client.getQueryData<WantedListView>(WANTED_LIST_KEY);
          const removed = view && lastRemoved(view);
          if (!removed) return { kind: "refused", why: "notFound" };
          const { item } = removed.row;
          const outcome = await addWanted({
            scryfallId: item.scryfallId,
            after: removed.after,
            quantity: item.quantity,
            strictness: item.strictness,
            finish: item.finish,
            language: item.language,
            minCondition: item.minCondition,
            priority: item.priority,
            forGifts: item.forGifts,
            forTrade: item.forTrade,
            source: item.source,
          });
          if (outcome.kind === "added") {
            show(client, (shown) => withRestored(shown, outcome.row));
          }
          if (outcome.kind === "listed") show(client, withoutRemoved);
          return outcome;
        }),
    };
  }, [client]);
}

/** The list, its next part and its writes. */
export function useWantedList() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: WANTED_LIST_KEY,
    queryFn: async () => withPart(null, await fetchWantedRows(null)),
    retry: false,
    // Read at each visit: a card may have been added from a deck since.
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [more, setMore] = useState<"idle" | "loading" | "failed">("idle");
  const isAsking = useRef(false);

  const loadMore = useCallback(async () => {
    const next = client.getQueryData<WantedListView>(WANTED_LIST_KEY)?.next;
    if (isAsking.current || next === undefined || next === null) return;
    isAsking.current = true;
    setMore("loading");
    try {
      const part = await fetchWantedRows(next);
      show(client, (view) => withPart(view, part));
      setMore("idle");
    } catch {
      setMore("failed");
    } finally {
      isAsking.current = false;
    }
  }, [client]);

  return {
    view: query.data,
    /** Why the list could not be read, null while it can. */
    unread: unreadReason(query.error),
    retry: () => void query.refetch(),
    more,
    loadMore,
    writes: useWantedListWrites(),
  };
}

function unreadReason(error: Error | null): WantedRefusal | null {
  if (error === null) return null;
  return error instanceof WantedListUnread ? error.why : "failed";
}
