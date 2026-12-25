/**
 * Reads what `POST /api/combos` answers into the context's `Combo`.
 *
 * Zod parses at the boundary (ADR 0003). The route sends combos field for field
 * as `Combo`, so the schema below is that type's runtime twin. `client/api.ts`
 * loads this module with a dynamic `import()`, which keeps Zod out of the
 * builder's first load (I-71 slice 7): import it no other way from the browser.
 *
 * @module combos/client/combo-lookup-response
 */
import { z } from "zod";
import {
  COMBO_BRACKET_TAGS,
  COMBO_ZONES,
  type Combo,
  type ComboPrerequisites,
} from "@/modules/combos/domain/combo";

const comboPrerequisitesSchema = z.object({
  otherPieces: z.array(z.string()),
  conditions: z.array(z.string()),
  manaNeeded: z.string(),
}) satisfies z.ZodType<ComboPrerequisites>;

/** A combo as `POST /api/combos` sends it. */
const comboSchema = z.object({
  id: z.string(),
  cards: z.array(z.string()),
  effects: z.array(z.string()),
  description: z.string(),
  isInfinite: z.boolean(),
  prerequisites: comboPrerequisitesSchema,
  startZones: z.record(z.string(), z.array(z.enum(COMBO_ZONES))),
  standaloneResults: z.array(z.string()),
  manaValueNeeded: z.number().int().nonnegative(),
  bracketTag: z.enum(COMBO_BRACKET_TAGS).nullable(),
}) satisfies z.ZodType<Combo>;

const comboLookupResponseSchema = z.object({
  combos: z.array(comboSchema),
});

/**
 * The combos of a lookup's answer.
 *
 * @param answer - the JSON body of a 200 answer, not trusted yet
 * @returns the combos, in the order the route sent them
 * @throws when the body is not a list of combos
 */
export function readComboLookupResponse(answer: unknown): Combo[] {
  const parsed = comboLookupResponseSchema.safeParse(answer);
  if (!parsed.success) {
    throw new Error("Combo lookup sent an unexpected response");
  }
  return parsed.data.combos;
}
