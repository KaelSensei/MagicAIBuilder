/**
 * What the player confirms of a preview: which lines, and what each said when they saw it (I-56
 * slice 2).
 *
 * Collection context, domain, pure, shared by the browser and the use case. The copies are never
 * written from a choice: they only tell whether the plan still says what the player saw.
 *
 * @module collection/wanted/fill/plan-choice
 */
import type { WantedItem } from "@/lib/collection/wanted/wanted-item";
import type { PlanChange } from "./weigh-plan";

/** Most lines one confirmation takes: as many as a paste, three Scryfall requests. */
export const MAX_FILLED_LINES = 200;

/** One line of a preview, as the player saw it. */
export type PlanChoice =
  | {
      readonly kind: "add";
      readonly scryfallId: string;
      readonly quantity: number;
    }
  | { readonly kind: "recount"; readonly id: string; readonly quantity: number }
  | { readonly kind: "remove"; readonly id: string };

/** @returns the choice that confirms this change */
export function choiceOf(change: PlanChange): PlanChoice {
  switch (change.kind) {
    case "add": {
      const { quantity, scryfallId } = change.wish;
      return { kind: "add", scryfallId, quantity };
    }
    case "recount": {
      const { id } = change.held.item;
      return { kind: "recount", id, quantity: change.need.quantity };
    }
    case "remove":
      return { kind: "remove", id: change.held.item.id };
    default: {
      const unhandled: never = change;
      return unhandled;
    }
  }
}

/** @returns what a line is about, whatever its copies: the same line in two previews */
export const lineKeyOf = (choice: PlanChoice): string =>
  `${choice.kind} ${choice.kind === "add" ? choice.scryfallId : choice.id}`;

/** @returns the text two choices share only when they write the same */
export const choiceKeyOf = (choice: PlanChoice): string =>
  choice.kind === "remove"
    ? lineKeyOf(choice)
    : `${lineKeyOf(choice)} ${choice.quantity}`;

/** @returns whether the list already is what the choice makes of it, as after an answer that got lost */
export function isMade(
  choice: PlanChoice,
  items: readonly WantedItem[]
): boolean {
  if (choice.kind === "remove") {
    return items.every(({ id }) => id !== choice.id);
  }
  return items.some(
    (item) =>
      item.source === "plan" &&
      item.quantity === choice.quantity &&
      (choice.kind === "add"
        ? item.scryfallId === choice.scryfallId
        : item.id === choice.id)
  );
}
