/**
 * When a combo lookup runs and how often: the names a list must hold before
 * the builder looks it up, then the limits per client address towards
 * `POST /api/combos` and per server instance towards Commander Spellbook.
 *
 * Domain of the combos context: numbers only, so the route, the browser hook
 * and the Edge-safe `index.ts` can read them. The hook applies the minimum, and
 * the bracket audit names it when the lookup never ran (I-77 4.3). The route
 * spends the per-client limit; the `ComboSourceBudget` adapter
 * (`infrastructure/spellbook-budget.ts`) spends the Spellbook one. Both
 * counters live in `lib/rate-limit.ts`, per instance.
 *
 * @module combos/domain/lookup-policy
 */

/**
 * Names a deck must hold before it is looked up: commander, partner and
 * main-deck rows together.
 *
 * Product choice, not a rule. A list of a few cards rarely holds a combo, and a
 * new deck changes on every click; each distinct list below the threshold
 * would otherwise cost one request and, on a cache miss, one Spellbook call.
 * Rows are counted, not copies: a row of twenty Islands counts once.
 *
 * The builder page gates the panel on its own count, `deck.cards.length`,
 * which includes every zone; the two disagree for a ten-row deck with cards in
 * the maybeboard (pinned in `useCombos.replay.test.tsx`; B2-43 would keep one
 * threshold if the owner settles OD-07 that way, as recommended).
 */
export const COMBO_LOOKUP_MINIMUM_NAMES = 10;

/** Window every combo lookup limit is counted over: one minute, Spellbook's own unit. */
export const COMBO_LOOKUP_WINDOW_MS = 60_000;

/**
 * Lookups one client address may make per window.
 *
 * The deck view asks once per distinct card list, so this allows one edit every
 * two seconds for a minute before a client is told to wait.
 */
export const COMBO_LOOKUPS_PER_CLIENT = 30;

/**
 * Calls this server instance may make to Commander Spellbook per window.
 *
 * Commander Spellbook publishes no hard limit; its API root says 80 requests
 * per minute "should be a safe rate", asks clients to stay sparse and to
 * handle 429 (https://backend.commanderspellbook.com/, read 2026-11-12). 60
 * stays under it whatever mix of clients is asking. Cache hits do not count,
 * and a refused call spends nothing.
 */
export const SPELLBOOK_CALLS_PER_WINDOW = 60;
