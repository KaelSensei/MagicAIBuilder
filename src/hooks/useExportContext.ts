"use client";
/**
 * The export context of the deck the export dialog shows (I-50 requirement
 * 2.1): the platform facts of its printings, and of the tokens, game helpers
 * and meld results they bring to the table (4.4, 4.6), read once per set of
 * printings from `GET /api/cards/platform` and cached by TanStack Query.
 *
 * Deck interchange, browser side. A failed read is not an error the dialog
 * blocks on: it gives the empty context, so every card keeps its stored name
 * and the dialog says the names were not checked (`uncheckedNames`), with a
 * way to read again for the targets that need more than names. A deck
 * whose cards name no valid printing needs no read and is ready at once.
 *
 * @module hooks/useExportContext
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  NO_EXPORT_CONTEXT,
  exportContextOf,
  type ExportContext,
} from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { STALE_TIME_24H } from "@/lib/query/stale-times";
import {
  fetchCardPlatforms,
  platformRequestIds,
} from "@/lib/scryfall/platform-client";

/** Whether the deck's export context is known yet. */
export type ExportContextState =
  | { readonly status: "loading" }
  | {
      readonly status: "ready";
      readonly context: ExportContext;
      /** Present when the read failed: reads the printings again. */
      readonly retry?: () => void;
    };

const LOADING: ExportContextState = { status: "loading" };

/** Every printing the deck's exports may write: command zone, then every zone. */
function printingsOf(deck: Deck): readonly (string | undefined)[] {
  return [deck.commander, deck.partner, deck.companion, ...deck.cards].map(
    (card) => card?.scryfallId
  );
}

/**
 * The export context of `deck`, or `loading` while its printings are read.
 *
 * The query key is the sorted list of printings, so reordering or editing a
 * card's quantity reuses the answer. A printing's layout never changes, so
 * the answer stays fresh, and kept after the dialog closes, for a day; a
 * failed read is not retried, as the route allows six reads a minute per
 * client. The read runs even when the browser reports itself offline
 * (`networkMode: "always"`): TanStack Query would otherwise pause it, and
 * the dialog would offer no output until the connection came back. Offline,
 * the read fails at once and every card keeps its stored name. This mode also
 * turns off the re-read on reconnect, on purpose: an open dialog keeps the
 * stored names rather than going back to "Checking…" with its buttons
 * disabled; reopening it reads again, since a failed read is never cached.
 *
 * @param deck - the deck to export
 * @returns `loading`, then `ready` with the facts read, or with the empty
 *   context and `retry` when the read failed; `loading` again while a retry
 *   reads
 */
export function useExportContext(deck: Deck): ExportContextState {
  const ids = useMemo(() => platformRequestIds(printingsOf(deck)), [deck]);
  const query = useQuery({
    queryKey: ["card-platforms", ...ids],
    queryFn: () => fetchCardPlatforms(ids),
    enabled: ids.length > 0,
    staleTime: STALE_TIME_24H,
    gcTime: STALE_TIME_24H,
    retry: false,
    networkMode: "always",
  });
  const context = useMemo(
    () => (query.data ? exportContextOf(query.data) : NO_EXPORT_CONTEXT),
    [query.data]
  );
  if (ids.length > 0 && query.isPending) return LOADING;
  if (query.isError) {
    return { status: "ready", context, retry: () => void query.refetch() };
  }
  return { status: "ready", context };
}
