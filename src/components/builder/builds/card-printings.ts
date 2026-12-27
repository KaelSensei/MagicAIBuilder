"use client";
/**
 * Where a build's cards get their printing from in the browser: the player's collection and their
 * saved rule (I-57).
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/card-printings
 */
import { getOwnedPrinting } from "@/lib/deck/store";
import { printingColumns } from "@/lib/deck/store-card-faces";
import type { PrintingColumns } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** @returns the printing the player owns, or null to keep the one found; never throws */
export async function ownedPrinting(
  card: ScryfallCard
): Promise<PrintingColumns | null> {
  const { other, printingSource } = await getOwnedPrinting(card);
  return printingSource === "owned"
    ? printingColumns(other ?? card, "owned")
    : null;
}
