/**
 * Reads the state of the deck's combo lookup (`useCombos`) as the combo data
 * a bracket estimate takes (I-77 4.3, issue #1840).
 *
 * Context: deck building. The one mapping the "To reach Bracket N" list, the
 * builder's bracket badge, its audit and the summary bar share, so all say the
 * same thing while the lookup is pending, once it fails, and for a list it
 * never covers (under `COMBO_LOOKUP_MINIMUM_NAMES` names the query stays
 * disabled, so no combo is known, not zero). Pure: it reads the query's fields
 * only, never the query itself.
 *
 * @module deck/combo-data-of
 */
import type { Combo } from "@/modules/combos";
import type { ComboData } from "./explain-bracket";

/** The fields of the combo lookup's query this mapping reads. */
export interface ComboLookupState {
  /** The combos found, once the lookup answered. */
  readonly data: readonly Combo[] | undefined;
  /**
   * True while the first answer for this deck's names is being fetched. False while that
   * fetch is paused offline, so `data` tells whether an answer came.
   */
  readonly isLoading: boolean;
  /** True once the lookup failed. */
  readonly isError: boolean;
  /**
   * False while the query is disabled: `useCombos` looks a list up only from
   * `COMBO_LOOKUP_MINIMUM_NAMES` names, so a shorter one is never asked about.
   */
  readonly isEnabled: boolean;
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
 * `pending` while it has not answered (loading, or paused offline with no
 * answer yet), `notLookedUp` while the query is
 * disabled (a list too short to be looked up, I-77 4.3), otherwise the combos
 * it found, dated by the lookup's answer.
 *
 * @param lookup - the query's `data`, `isLoading`, `isError`, `isEnabled` and
 *   `dataUpdatedAt`
 * @returns the combo data `explainBracket` and the badge read
 */
export function comboDataOf(lookup: ComboLookupState): ComboData {
  if (lookup.isError) return { kind: "unavailable" };
  if (lookup.isLoading) return { kind: "pending" };
  if (!lookup.isEnabled) return { kind: "notLookedUp" };
  // An enabled lookup with no answer and no failure has not answered yet: offline, TanStack
  // Query pauses the fetch, so it is not loading either. No combo is known, not zero.
  if (lookup.data === undefined) return { kind: "pending" };
  return {
    kind: "found",
    combos: lookup.data,
    fetchedAt: answeredAt(lookup.updatedAt),
  };
}
