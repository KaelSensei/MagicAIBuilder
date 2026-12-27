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

/** Body of `POST /api/decks/[id]/fork`, which may be left out: a fork keeps its source's printings (3.3). */
export const forkDeckSchema = z.strictObject({
  printings: copiedPrintingsChoiceSchema.default("source"),
});
