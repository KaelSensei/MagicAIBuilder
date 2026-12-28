/**
 * The form of a wanted card, before it is sent: what the player typed, and what they changed.
 *
 * Collection context, pure.
 *
 * @module collection/wanted/wanted-form
 */
import { wholeNameOf } from "@/lib/scryfall/reversible";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PrintingFacts } from "./printing-facts";
import { printingOfCard } from "./printing-of-card";
import { MAX_WANTED_QUANTITY, type WantedFields } from "./wanted-item";
import type { WantedItemChange, WantedRow } from "./wanted-list";

/** The fields as the form holds them: the quantity stays as typed. */
export interface WantedFormValues extends Omit<WantedFields, "quantity"> {
  readonly quantity: string;
}

/** The printing a form speaks of. */
export interface FormPrinting {
  readonly scryfallId: string;
  readonly cardName: string;
  readonly setCode: string;
  readonly collectorNumber: string;
  readonly facts: PrintingFacts;
}

export const formValuesOf = (fields: WantedFields): WantedFormValues => ({
  quantity: String(fields.quantity),
  strictness: fields.strictness,
  finish: fields.finish,
  language: fields.language,
  minCondition: fields.minCondition,
  priority: fields.priority,
  forGifts: fields.forGifts,
  forTrade: fields.forTrade,
});

export const formPrintingOf = ({ item, facts }: WantedRow): FormPrinting => ({
  scryfallId: item.scryfallId,
  cardName: item.cardName,
  setCode: item.setCode,
  collectorNumber: item.collectorNumber,
  facts,
});

/** @returns the fields to send, or null when the quantity is no whole number the list accepts */
export function fieldsOf(values: WantedFormValues): WantedFields | null {
  const typed = values.quantity.trim();
  const quantity = /^\d+$/.test(typed) ? Number(typed) : 0;
  return quantity >= 1 && quantity <= MAX_WANTED_QUANTITY
    ? { ...values, quantity }
    : null;
}

/** @returns only what differs from the item as the form opened it, null when nothing does */
export function changeBetween(
  { item }: WantedRow,
  fields: WantedFields,
  scryfallId: string
): WantedItemChange | null {
  const changed: Partial<WantedFields> = {
    ...(fields.quantity !== item.quantity && { quantity: fields.quantity }),
    ...(fields.strictness !== item.strictness && {
      strictness: fields.strictness,
    }),
    ...(fields.finish !== item.finish && { finish: fields.finish }),
    ...(fields.language !== item.language && { language: fields.language }),
    ...(fields.minCondition !== item.minCondition && {
      minCondition: fields.minCondition,
    }),
    ...(fields.priority !== item.priority && { priority: fields.priority }),
    ...(fields.forGifts !== item.forGifts && { forGifts: fields.forGifts }),
    ...(fields.forTrade !== item.forTrade && { forTrade: fields.forTrade }),
  };
  if (scryfallId !== item.scryfallId) return { scryfallId, fields: changed };
  return Object.keys(changed).length > 0 ? { fields: changed } : null;
}

/** @returns the printing a player chose, as Scryfall just described it */
export function formPrintingOfCard(card: ScryfallCard): FormPrinting {
  const reading = printingOfCard(card, new Date());
  return {
    scryfallId: card.id,
    cardName: wholeNameOf(card.name),
    setCode: card.set ?? "",
    collectorNumber: card.collector_number ?? "",
    facts: reading.facts,
  };
}
