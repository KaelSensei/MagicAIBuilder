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
import { FOUNDATIONS_COMMANDER_PRECONS } from "./foundations-commander/lists";

/**
 * Every published version. A new line, or a corrected list as its next
 * version, is appended; a published version never changes.
 */
export const PUBLISHED_PRECONS: Catalogue = [...FOUNDATIONS_COMMANDER_PRECONS];
