/**
 * Which printings a copy takes, in the requests that copy another player's cards (I-57 slice 8). The
 * request names a choice and no printing: the server reads the rule and the printings itself.
 *
 * @module validation/copied-printings
 */
import { z } from "zod";
import { COPIED_PRINTINGS_CHOICES } from "@/lib/deck/copied-printings";

/** `source` or `rule`. */
export const copiedPrintingsChoiceSchema = z.enum(COPIED_PRINTINGS_CHOICES);

/** What `buildSlug` makes, with room to spare: a name has at most 60 characters. */
const buildAddress = z.string().regex(/^[a-z0-9-]{1,200}$/);

/** Body of `POST /api/decks/[id]/fork`, which may be left out: a fork keeps its source's printings (3.3). */
export const forkDeckSchema = z.strictObject({
  printings: copiedPrintingsChoiceSchema.default("source"),
  /** The build being read, by its address (I-55 9.5); left out for the main build. */
  build: buildAddress.optional(),
});
