/**
 * What the browser asks to fill the wanted list from the player's decks (I-56 slice 2).
 *
 * Collection context, browser only, beside `wanted-list-requests.ts` and with its refusals. A file of
 * its own, loaded with the dialog.
 *
 * @module collection/wanted/fill/wanted-fill-requests
 */
import {
  jsonOf,
  send,
  WantedListUnread,
  type WantedRefused,
} from "@/lib/collection/wanted/wanted-list-requests";
import { isRecord } from "@/lib/guards";
import type { PlanDeck } from "./plan-reader";
import type { FillOutcome, FillRequest } from "./wanted-fill";

/** As long as a paste: a first preview may wait for Scryfall behind other players' on the server. */
const FILL_DEADLINE_MS = 45_000;

/** What a request came to. */
export type FillAnswer = Exclude<FillOutcome, { readonly kind: "refused" }>;

// The route and the page are deployed together: the shape is checked, not each field.
const isPreview = (value: unknown): boolean =>
  isRecord(value) &&
  Array.isArray(value.lines) &&
  Array.isArray(value.listed) &&
  Array.isArray(value.gone);
const isAnswer = (body: unknown): body is FillAnswer =>
  isRecord(body) &&
  (body.kind === "filled"
    ? typeof body.added === "number"
    : (body.kind === "preview" || body.kind === "changed") &&
      isPreview(body.preview));
const isDecks = (
  body: unknown
): body is { readonly decks: readonly PlanDeck[] } =>
  isRecord(body) && Array.isArray(body.decks);

const FILL = "/api/wishlist/fill";

/**
 * Asks for a preview, or confirms one. `failed` leaves open whether a confirmation was written: sent
 * again, it writes nothing twice.
 */
export const fillWanted = (
  request: FillRequest
): Promise<FillAnswer | WantedRefused> =>
  send(
    FILL,
    { method: "POST", body: request, deadlineMs: FILL_DEADLINE_MS },
    jsonOf(isAnswer)
  );

/** @throws `WantedListUnread`, which says why */
export async function fetchFillDecks(): Promise<readonly PlanDeck[]> {
  const answer = await send(FILL, { method: "GET" }, jsonOf(isDecks));
  if ("kind" in answer) throw new WantedListUnread(answer.why);
  return answer.decks;
}
