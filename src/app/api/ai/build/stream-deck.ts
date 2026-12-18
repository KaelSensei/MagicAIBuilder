/**
 * Turns a checked decklist into the build stream's events.
 *
 * Lives beside `route.ts` because a Next.js route file may only export the
 * HTTP verbs: an exported helper there fails the build. There is no per-card
 * delay. It used to burn three seconds of the function budget for a cosmetic
 * effect.
 *
 * @module ai/build/stream-deck
 */
import type {
  AIDeckResponse,
  BuildEvent,
  BuildSource,
  DeckCorrection,
} from "./types";
import type { ModelCallIdentity } from "@/lib/ai/reproduction-statement";
import { statusEvent } from "./status-event";

/**
 * Emits the commander, one event per list entry, and the done event.
 *
 * A quantity of 0, a negative or a non-integer becomes 1, so a basic land
 * the model counted as 0 still arrives as one copy.
 *
 * @param emit - sends one stream event
 * @param deck - the checked list
 * @param done - the source, the check's changes, and the call's identity
 */
export function streamDeck(
  emit: (event: BuildEvent) => void,
  deck: AIDeckResponse,
  done: {
    readonly source: BuildSource;
    readonly corrections: readonly DeckCorrection[];
    readonly reproduction: ModelCallIdentity;
  }
): void {
  emit({ type: "commander", name: deck.commander });
  emit(statusEvent("building"));

  let total = 0;
  for (const card of deck.cards) {
    const quantity = Math.max(1, Math.floor(card.quantity || 1));
    total += quantity;
    emit({ type: "card", name: card.name, category: card.category, quantity });
  }

  if (deck.partner) {
    total += 1;
    emit({
      type: "card",
      name: deck.partner,
      category: "commander",
      quantity: 1,
    });
  }

  emit({
    type: "done",
    totalCards: total,
    source: done.source,
    corrections: done.corrections,
    reproduction: done.reproduction,
  });
}
