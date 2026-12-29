/**
 * What a request about a slot changes, or why it is refused (I-113 slice 2).
 *
 * Deck building context, application. A deck is checked against the player's own decks and a planned
 * commander against Scryfall's answer: nothing is taken from what the request says of them.
 *
 * @module deck/projects/slot-changes
 */
import type { IdentityColor } from "@/lib/deck/player-stats";
import { slotFit, type ProjectSlot } from "@/lib/deck/project-fill";
import type { SlotChange } from "./deck-project";
import type { ProjectCommanders } from "./project-commanders";
import { canFillASlot, type ProjectDecks } from "./project-decks";

/** The commander the player asks for: by Oracle id alone, never by what the request says of it. */
export interface PlanRequest {
  readonly commanderOracleId: string;
  readonly note?: string;
}

/** What the player asks of a slot. */
export type SlotRequest =
  | Exclude<SlotChange, { readonly kind: "plan" }>
  | { readonly kind: "plan"; readonly plan: PlanRequest | null };

/** Why a slot did not change. */
export type SlotRefusal =
  | {
      readonly why:
        | "notFound"
        | "deckGone"
        | "deckDoesNotFit"
        | "cardGone"
        | "cardUnknown"
        | "notACommander";
    }
  | {
      readonly why: "commanderDoesNotFit";
      /** The identity of the commander asked for, so that the page can say it. */
      readonly identity: readonly IdentityColor[];
    };

/** @returns the change a request comes to, or why it is refused */
export function slotChanges({
  decks,
  commanders,
}: {
  readonly decks: ProjectDecks;
  readonly commanders: ProjectCommanders;
}): (
  userId: string,
  slot: ProjectSlot,
  request: SlotRequest
) => Promise<SlotChange | SlotRefusal> {
  /** The change a request comes to, or why it is refused. */
  async function changeFor(
    userId: string,
    slot: ProjectSlot,
    request: SlotRequest
  ): Promise<SlotChange | SlotRefusal> {
    switch (request.kind) {
      case "skip":
        return request;
      case "pin":
        return request.deckId === null
          ? request
          : pinOf(userId, slot, request.deckId);
      case "plan":
        return request.plan === null
          ? { kind: "plan", plan: null }
          : planOf(slot, request.plan);
      default: {
        const unhandled: never = request;
        return unhandled;
      }
    }
  }

  async function pinOf(
    userId: string,
    slot: ProjectSlot,
    deckId: string
  ): Promise<SlotChange | SlotRefusal> {
    const owned = await decks.read(userId, [deckId]);
    const deck = owned.find((candidate) => candidate.deckId === deckId);
    if (deck === undefined) return { why: "deckGone" };
    return canFillASlot(deck) && slotFit(slot, deck).kind === "fits"
      ? { kind: "pin", deckId }
      : { why: "deckDoesNotFit" };
  }

  async function planOf(
    slot: ProjectSlot,
    { commanderOracleId, note }: PlanRequest
  ): Promise<SlotChange | SlotRefusal> {
    const answer = await commanders.read(commanderOracleId);
    if (answer.state === "gone") return { why: "cardGone" };
    if (answer.state === "unknown") return { why: "cardUnknown" };
    const { card } = answer;
    if (!card.canLead) return { why: "notACommander" };
    // CR 903.4: a deck led by this card alone has exactly its identity.
    if (slotFit(slot, { colorIdentity: card.identity }).kind !== "fits") {
      return { why: "commanderDoesNotFit", identity: card.identity };
    }
    const plan = { commanderOracleId: card.oracleId, commanderName: card.name };
    return { kind: "plan", plan: note ? { ...plan, note } : plan };
  }

  return changeFor;
}
