/**
 * The Spellbook budget: the `ComboSourceBudget` port over the server's
 * rate limiter, counting this server instance's calls to Commander Spellbook.
 *
 * An adapter of the combos context. The window and the limit come from
 * `domain/lookup-policy.ts`, which `lib/rate-limit/limits.ts` reads; the
 * counter is per instance, like the cache, so a cold instance starts with a
 * full budget.
 *
 * @module combos/infrastructure/spellbook-budget
 */
import "server-only";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ComboSourceBudget } from "@/modules/combos/application/ports";

/** The budget `server.ts` wires into the lookup. */
export const spellbookBudget: ComboSourceBudget = {
  take: () => checkRateLimit("spellbook-upstream", "this-instance"),
};
