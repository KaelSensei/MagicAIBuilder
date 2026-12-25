/**
 * The precon lists the site publishes (I-17 slice 1).
 *
 * Server-only: the lists hold hundreds of printing ids, and a page's JavaScript
 * must not carry them.
 *
 * @module precon/published-precons
 */
import "server-only";
import type { Catalogue } from "./catalogue";

/** No lists yet. I-67 slice 13 appends the first dated set. */
export const PUBLISHED_PRECONS: Catalogue = [];
