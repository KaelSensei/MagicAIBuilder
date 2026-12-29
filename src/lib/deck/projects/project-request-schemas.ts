/**
 * What the project routes accept: a template by its name, bounded text, and one change of one slot at
 * a time.
 *
 * Deck building context, validation at the border. A name and a note are the only typed text, and a
 * commander is named by its Oracle id alone.
 *
 * @module deck/projects/project-request-schemas
 */
import { z } from "zod";
import { PROJECT_TEMPLATES } from "@/lib/deck/project-templates";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";
import {
  MAX_PLAN_NOTE,
  MAX_PROJECT_NAME,
  type NewDeckProject,
} from "./deck-project";
import type { SlotRequest } from "./slot-changes";

/** The id of a row, as `cuid()` writes it. Another text names no project and no deck. */
export const rowIdSchema = z.string().regex(/^[\w-]{1,64}$/);

/** One line of typed text: every run of blanks is one space, and no control character is kept. */
const lineOf = (max: number) =>
  z
    .string()
    .transform((typed) => typed.replaceAll(/[\s\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().max(max));

const nameSchema = lineOf(MAX_PROJECT_NAME).pipe(z.string().min(1));

/** `POST /api/projects`. */
export const newProjectSchema = z.strictObject({
  name: nameSchema,
  template: z.enum(PROJECT_TEMPLATES),
}) satisfies z.ZodType<NewDeckProject>;

/** `PATCH /api/projects/[id]`. */
export const renameSchema = z.strictObject({ name: nameSchema });

/** `PATCH /api/projects/[id]/slots/[key]`. */
export const slotRequestSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("pin"), deckId: rowIdSchema.nullable() }),
  z.strictObject({ kind: z.literal("skip"), skipped: z.boolean() }),
  z.strictObject({
    kind: z.literal("plan"),
    plan: z
      .strictObject({
        // Scryfall writes its ids in lower case.
        commanderOracleId: scryfallIdSchema.toLowerCase(),
        note: lineOf(MAX_PLAN_NOTE).optional(),
      })
      .nullable(),
  }),
]) satisfies z.ZodType<SlotRequest>;
