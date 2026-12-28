"use client";
/**
 * The builder's combo lookup: which combos the active deck holds, as one
 * TanStack Query per distinct card list.
 *
 * The browser side of the combos context. `combosQuery` decides when a deck is
 * worth looking up (the ten-card minimum) and which of its cards are sent
 * (command zone and main deck). The panel reads the query's
 * `data`, `isLoading`, `isError` and `dataUpdatedAt`; bracket scoring reads
 * `data`. Canonical form, caching and Spellbook limits are the server's job
 * (`application/lookup-deck-combos.ts`).
 *
 * @module combos/client/useCombos
 */
import { useQuery } from "@tanstack/react-query";
import type { Deck } from "@/lib/deck/types";
import { combosQuery } from "@/modules/combos/client/combos-query";

/**
 * The combos the active deck can assemble, from one lookup per distinct card
 * list.
 *
 * @param deck - the active deck, or null while none is loaded
 */
export const useCombos = (deck: Deck | null) => useQuery(combosQuery(deck));
