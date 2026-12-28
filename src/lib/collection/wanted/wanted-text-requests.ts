/**
 * What the browser asks of the wanted list as text: weigh a paste, add it, and read the whole list
 * (I-56 requirement 1.6).
 *
 * Collection context, browser only, beside `wanted-list-requests.ts` and with its refusals. A file
 * of its own, so that the printing selector, which adds one card, does not load it.
 *
 * @module collection/wanted/wanted-text-requests
 */
import { isRecord } from "@/lib/guards";
import {
  jsonOf,
  send,
  WantedListUnread,
  type WantedRefused,
} from "./wanted-list-requests";
import type { PasteOutcome, PasteRequest } from "./wanted-paste";

/** A paste may wait for three Scryfall requests behind other players' on the server. */
const PASTE_DEADLINE_MS = 45_000;

/** What a paste came to. */
export type WantedPasted = Exclude<PasteOutcome, { readonly kind: "refused" }>;

const isPasted = (body: unknown): body is WantedPasted =>
  isRecord(body) &&
  body.kind === "pasted" &&
  Array.isArray(body.added) &&
  Array.isArray(body.listed);
const isText = (body: unknown): body is { readonly text: string } =>
  isRecord(body) && typeof body.text === "string";

/** Weighs a paste or adds it. `failed` leaves open whether it was added: sent again, it adds nothing twice. */
export const pasteWanted = (
  request: PasteRequest
): Promise<WantedPasted | WantedRefused> =>
  send(
    "/api/wishlist/paste",
    { method: "POST", body: request, deadlineMs: PASTE_DEADLINE_MS },
    jsonOf(isPasted)
  );

/** @throws `WantedListUnread`, which says why */
export async function fetchWantedText(): Promise<string> {
  const answer = await send(
    "/api/wishlist/export",
    { method: "GET" },
    jsonOf(isText)
  );
  if ("kind" in answer) throw new WantedListUnread(answer.why);
  return answer.text;
}
