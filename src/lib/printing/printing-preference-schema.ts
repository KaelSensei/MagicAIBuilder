/**
 * The body of `PUT /api/user/printing-preference` and of
 * `POST /api/printings/preview`: a whole rule, checked strictly (I-57 slice 4).
 *
 * @module printing/printing-preference-schema
 */
import { z } from "zod";
import { ruleOf } from "./printing-preference";
import { PLAIN_ORDERS, PREFERRED_FRAMES } from "./printing-rule";

const switches = {
  excludeUniversesBeyond: z.boolean(),
  excludeSecretLair: z.boolean(),
  excludeTheList: z.boolean(),
  excludePromo: z.boolean(),
  ownedFirst: z.boolean(),
};

/**
 * Every field is required and no other is accepted, so a body can never save half
 * a rule. A frame comes with the `frame` order, and null with any other.
 * Parses to a `PrintingRule`.
 */
export const printingRuleSchema = z
  .discriminatedUnion("order", [
    z.strictObject({
      order: z.enum(PLAIN_ORDERS),
      frame: z.null(),
      ...switches,
    }),
    z.strictObject({
      order: z.literal("frame"),
      frame: z.enum(PREFERRED_FRAMES),
      ...switches,
    }),
  ])
  .transform(ruleOf);
