/**
 * The body of `POST /api/collection/precon`, as the browser sends it.
 *
 * It names the precon and never its cards: the server reads the list from the
 * catalogue. The counts are the ones the page read, which the server compares
 * with the stored ones before it writes.
 *
 * @module collection/precon-box/box-request
 */

/** One published list. */
export interface PreconRef {
  readonly precon: string;
  readonly version: number;
}

/** Non-foil copies by printing, as JSON: only the printings the player owns. */
export type WireCounts = readonly (readonly [
  scryfallId: string,
  copies: number,
])[];

/** Add the box, or take it back. */
export type PreconBoxRequest = PreconRef & {
  /** The copies held before the box was added. */
  readonly before: WireCounts;
} & (
    | { readonly action: "add" }
    | {
        readonly action: "take-back";
        /** The copies held now. */
        readonly now: WireCounts;
      }
  );
