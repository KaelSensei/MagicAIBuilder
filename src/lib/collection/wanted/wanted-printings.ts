/**
 * The port the wanted list reads printings through (I-56 slice 1).
 *
 * Collection context, application, types only. `scryfall-printings.ts` is the adapter, on the shared
 * card cache, and `testing/in-memory-printings.ts` the fake.
 *
 * @module collection/wanted/wanted-printings
 */
import type { PrintingFacts } from "./printing-facts";
import type { WantedPrinting } from "./wanted-item";

/** What a printing came to: `printing` is what an item stores of it. */
export type PrintingRead =
  | {
      readonly facts: Extract<PrintingFacts, { readonly state: "served" }>;
      readonly printing: WantedPrinting;
    }
  | { readonly facts: Exclude<PrintingFacts, { readonly state: "served" }> };

/** Why a printing cannot be wanted: it is on no paper, or Scryfall gave no answer. */
export type NoPrinting = Exclude<
  PrintingFacts,
  { readonly state: "served" }
>["state"];

/** Where printings are read. It never rejects for the catalogue: an id without an answer is `unknown`. */
export interface WantedPrintings {
  /** @returns the reading of any of these printings, named by their Scryfall ids */
  readonly read: (
    ids: readonly string[]
  ) => Promise<(id: string) => PrintingRead>;
}
