/**
 * What the browser asks of a player's pins: to pin a printing, to remove a pin, and the list (I-57
 * slice 11).
 *
 * Deck building, browser only, in the chunks of the printing selector and of Settings → Printings.
 * The routes' own `error` texts are English and never shown.
 *
 * @module printing/printing-pin-requests
 */
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type { PrintingColumns } from "@/lib/deck/types";
import { isRecord } from "@/lib/guards";
import type { ListedPin, PrintingPinsAnswer } from "./printing-pin";

/** Why a pin was not saved or removed. */
export type PinRefusal = "signedOut" | "full" | "gone" | "tooMany" | "failed";

/** What pinning came to: `columns` is what adding the card now gives. */
export type PinOutcome =
  | { readonly kind: "pinned"; readonly columns: PrintingColumns }
  | { readonly kind: "refused"; readonly why: PinRefusal };

const REFUSALS: ReadonlyMap<number, PinRefusal> = new Map([
  [401, "signedOut"],
  [404, "gone"],
  [409, "full"],
  [429, "tooMany"],
]);

const refusalOf = (status: number): PinRefusal =>
  REFUSALS.get(status) ?? "failed";

const pinUrl = (scryfallId: string) =>
  `/api/user/printing-pins/${encodeURIComponent(scryfallId)}`;

/** The route and the page are deployed together: the shape is checked, not each column. */
const hasColumns = (
  body: unknown
): body is { readonly columns: PrintingColumns } =>
  isRecord(body) && isRecord(body.columns);

const isPinsAnswer = (body: unknown): body is PrintingPinsAnswer =>
  isRecord(body) &&
  Array.isArray(body.pins) &&
  body.pins.every((pin) => isRecord(pin) && typeof pin.cardName === "string");

/** Pins a printing in place of the card's former pin. Never throws: no answer in time is `failed`. */
export async function pinPrinting(scryfallId: string): Promise<PinOutcome> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await fetch(pinUrl(scryfallId), {
        method: "PUT",
        signal,
      });
      if (!response.ok) {
        return { kind: "refused", why: refusalOf(response.status) };
      }
      const body: unknown = await response.json();
      if (!hasColumns(body)) return { kind: "refused", why: "failed" };
      // The next card added must ask, even if this player had neither rule nor pin until now.
      const { printingRuleWasSaved } = await import("./ask-printing-rule");
      printingRuleWasSaved();
      return { kind: "pinned", columns: body.columns };
    });
  } catch {
    return { kind: "refused", why: "failed" };
  }
}

/** Removes the pin of a printing. Never throws. @returns null once removed, else why not */
export async function unpinPrinting(
  scryfallId: string
): Promise<PinRefusal | null> {
  try {
    const { ok, status } = await withRequestDeadline((signal) =>
      fetch(pinUrl(scryfallId), { method: "DELETE", signal })
    );
    return ok ? null : refusalOf(status);
  } catch {
    return "failed";
  }
}

/** @returns the player's pins, by card name @throws when the server gives none */
export async function fetchPins(): Promise<readonly ListedPin[]> {
  return withRequestDeadline(async (signal) => {
    const response = await fetch("/api/user/printing-pins", { signal });
    const body: unknown = response.ok ? await response.json() : null;
    if (!isPinsAnswer(body)) throw new Error("No list of pinned printings");
    return body.pins;
  });
}
