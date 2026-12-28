/**
 * What pasting a text would do to the wanted list, before anything is written (I-56
 * requirement 1.6): the lines read, the cards looked up, and the wishes the list holds already.
 *
 * Collection context, browser side. It never throws: each way to fail is an answer the dialog has a
 * sentence for.
 *
 * @module collection/wanted/weigh-paste
 */
import { logScryfallLookupFailure } from "@/lib/scryfall/log-lookup-failure";
import { cardsToPaste, lookUpPaste, type PasteReading } from "./paste-lookup";
import { readPastedList, type PasteRead } from "./pasted-list";
import type { WantedRefusal } from "./wanted-list-requests";
import { pasteWanted } from "./wanted-text-requests";

/** A paste ready to be confirmed. */
export interface WeighedPaste {
  readonly kind: "weighed";
  readonly reading: PasteReading;
  /** The wishes, by `wishKeyOf`, that the list holds already. */
  readonly listed: ReadonlySet<string>;
}

/** Why a text could not be weighed. */
export type PasteProblem =
  | Exclude<PasteRead, { readonly kind: "read" }>
  | { readonly kind: "refused"; readonly why: WantedRefusal };

async function lookUp(
  ...asked: Parameters<typeof lookUpPaste>
): Promise<PasteReading | null> {
  try {
    return await lookUpPaste(...asked);
  } catch (error) {
    logScryfallLookupFailure(error, "PasteWantedDialog.check", {
      blocked: "Pasted cards not asked for during a 429 block",
      failed: "Pasted card lookup failed",
    });
    return null;
  }
}

/** @param lang - the player's Scryfall language code */
export async function weighPaste(
  text: string,
  lang: string
): Promise<WeighedPaste | PasteProblem> {
  const pasted = readPastedList(text);
  if (pasted.kind !== "read") return pasted;
  const reading = await lookUp(pasted.list, lang);
  if (reading === null) return { kind: "refused", why: "unknown" };

  const cards = cardsToPaste(reading);
  if (cards.length === 0) {
    return { kind: "weighed", reading, listed: new Set() };
  }
  const outcome = await pasteWanted({ mode: "preview", cards });
  return outcome.kind === "refused"
    ? outcome
    : { kind: "weighed", reading, listed: new Set(outcome.listed) };
}
