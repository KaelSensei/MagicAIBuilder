/**
 * Reads the state of the deck's combo lookup (`useCombos`) as the combo data
 * a bracket estimate takes (I-77 4.3, issue #1840).
 *
 * Context: deck building. The one mapping the "To reach Bracket N" list and
 * the builder's bracket badge share, so both say the same thing while the
 * lookup is pending and once it fails. Pure: it reads the query's fields
 * only, never the query itself.
 *
 * Not responsible for: a list the lookup never covers (under ten names, the
 * query stays disabled). It reads as no combo found, as before; I-77 slice 2
 * owns its "not checked" state.
 *
 * @module deck/combo-data-of
 */
import type { Combo } from "@/modules/combos";
import type { ComboData } from "./explain-bracket";

/** The fields of the combo lookup's query this mapping reads. */
export interface ComboLookupState {
  /** The combos found, once the lookup answered. */
  readonly data: readonly Combo[] | undefined;
  /** True while the first answer for this deck's names is awaited. */
  readonly isLoading: boolean;
  /** True once the lookup failed. */
  readonly isError: boolean;
  /**
   * When the lookup last answered, in epoch milliseconds (the query's
   * `dataUpdatedAt`): 0 or absent while it never has.
   */
  readonly updatedAt?: number;
}

/**
 * The moment the lookup answered, as the audit's "listed on DATE" reads it
 * (I-77 3.1), or null when it never answered: a date is never guessed.
 */
function answeredAt(updatedAt: number | undefined): string | null {
  if (updatedAt === undefined || updatedAt <= 0) return null;
  return new Date(updatedAt).toISOString();
}

/**
 * The combo data a lookup state gives: `unavailable` once it failed,
 * `pending` while it has not answered, otherwise the combos it found, dated
 * by the lookup's answer.
 *
 * @param lookup - the query's `data`, `isLoading`, `isError` and `dataUpdatedAt`
 * @returns the combo data `explainBracket` and the badge read
 */
export function comboDataOf(lookup: ComboLookupState): ComboData {
  if (lookup.isError) return { kind: "unavailable" };
  if (lookup.isLoading) return { kind: "pending" };
  return {
    kind: "found",
    combos: lookup.data ?? [],
    fetchedAt: answeredAt(lookup.updatedAt),
  };
}
