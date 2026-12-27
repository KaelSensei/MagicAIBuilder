/**
 * The combo lookup of a completion: Commander Spellbook through the combos module (I-76 slice 6).
 *
 * Deck building, server adapter of `CombosOfList`.
 *
 * @module deck/completion-combo-lookup
 */
import "server-only";
import { lookupDeckCombos } from "@/modules/combos/server";
import type { CombosOfList } from "./completion-combo-guard";

/** A failed lookup is null, never an empty list. */
export const combosOf: CombosOfList = async (list) => {
  const result = await lookupDeckCombos(list);
  return result.status === "ok" ? result.combos : null;
};
