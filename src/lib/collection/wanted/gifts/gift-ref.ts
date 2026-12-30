/**
 * How the browser names a card of a gift page: by a word only that page's link can lead to.
 *
 * Collection context, server only. The item's id stays on the server: it is the owner's own handle
 * on the item, and a stranger has no use for it. The word changes with the link, so one kept from a
 * link that was replaced names nothing any more.
 *
 * @module collection/wanted/gifts/gift-ref
 */
import { createHash } from "node:crypto";

/** 96 bits of the hash: enough to tell the cards of one list apart. */
const REF_LENGTH = 16;

/** @returns the card's reference on the page of that link */
export function giftRef(token: string, itemId: string): string {
  return createHash("sha256")
    .update(`${token}:${itemId}`)
    .digest("base64url")
    .slice(0, REF_LENGTH);
}
