/**
 * The look of the playtest buttons that change a total: life, counters, commander damage.
 *
 * Playtest, UI. The sign or the word on the button says what it does; the tone only adds to it
 * (I-49 requirement 2.5).
 *
 * @module components/playtest/change-tone
 */

/** A button that adds: life gained, a counter put on. */
export const GAIN_BUTTON_CLASS =
  "border border-[var(--tone-success-border)] bg-[var(--tone-success-fill)] text-[var(--tone-success)] hover:border-[var(--tone-success)]";

/** A button that takes away: life lost, a counter or a permanent removed, damage dealt. */
export const LOSS_BUTTON_CLASS =
  "border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)] text-[var(--tone-danger)] hover:border-[var(--tone-danger)]";
