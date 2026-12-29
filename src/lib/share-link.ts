/**
 * The links that open one thing of a player's to whoever holds them: a deck (`/share/[token]`) and a
 * gift page (`/wishlist/[token]`).
 *
 * Shared kernel, server only. The token is the only credential, so it is drawn at random, never
 * logged, and never derived from what it opens. Not responsible for storing or revoking one.
 *
 * @module share-link
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { requestOrigin } from "@/lib/api/request-origin";

/** 72 bits: nobody finds a live link by trying some. */
const TOKEN_BYTES = 9;

/**
 * Minted tokens are 12 base64url characters. The limit of 64 leaves room for
 * a longer scheme without a schema change, and it keeps a URL's worth of junk
 * out of the query and the cache.
 */
const SHARE_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/** @returns a new token, 12 characters that need no escaping in an address */
export function newShareToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** Whether a link's token, taken from an address unchecked, may be looked up. */
export function isShareToken(value: string): boolean {
  return SHARE_TOKEN_PATTERN.test(value);
}

/**
 * The whole address to copy: on the configured public address, or on the site
 * the owner is using when none is configured, since a path alone opens nothing
 * once pasted in a chat.
 *
 * @param path - the locale-free path of the page, its token included
 */
export function shareAddress(request: Request, path: string): string {
  const origin = process.env.NEXT_PUBLIC_APP_URL || requestOrigin(request);
  return new URL(path, origin).href;
}
