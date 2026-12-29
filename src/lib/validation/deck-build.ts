/**
 * The request bodies of the deck build routes (I-55 slices 2, 3, 6, 7, 8 and 11).
 *
 * Deck building. Strict: a body with any other field is refused.
 *
 * @module validation/deck-build
 */
import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import {
  MAX_BUILD_DESCRIPTION_LENGTH,
  MAX_BUILD_NAME_LENGTH,
  MAX_CHANGES_PER_BUILD,
  MAX_COPIES_PER_LINE,
  MAX_EDITS_PER_WRITE,
  MAX_EDITS_TOGETHER,
  MAX_PASTED_LIST_LENGTH,
} from "@/lib/deck/builds/build-limits";
import { BUILD_VISIBILITIES } from "@/lib/deck/builds/build-visibility";
import { lineKey } from "@/lib/deck/bulk-edit";
import { rowFillsCommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { sanitizeDisplayName } from "@/lib/deck/display-name";
import { MAX_DECKLIST_LINES } from "@/lib/deck/import";
import { addCardSchema, commandSlotSchema, VALID_ZONES } from "./card";

/** The brackets a deck itself may be given (`patchDeckSchema`). */
const bracket = z.number().int().min(1).max(5).nullable();

const name = z
  .string()
  .trim()
  .max(MAX_BUILD_NAME_LENGTH)
  .transform((typed) => sanitizeDisplayName(typed, MAX_BUILD_NAME_LENGTH))
  .refine((cleaned) => cleaned !== "", "A name is needed");

const description = z
  .string()
  .trim()
  .max(MAX_BUILD_DESCRIPTION_LENGTH)
  .transform(
    (typed) => sanitizeDisplayName(typed, MAX_BUILD_DESCRIPTION_LENGTH) || null
  )
  .nullable();

const source = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("main") }),
  z.strictObject({
    kind: z.literal("snapshot"),
    snapshotId: z.string().min(1).max(100),
  }),
  z.strictObject({
    kind: z.literal("deck"),
    deckId: z.string().min(1).max(100),
  }),
  z.strictObject({
    kind: z.literal("list"),
    text: z
      .string()
      .max(MAX_PASTED_LIST_LENGTH)
      // The parser reads no further, and a card must not go unseen.
      .refine(
        (text) => text.split("\n").length <= MAX_DECKLIST_LINES,
        `At most ${MAX_DECKLIST_LINES} lines`
      ),
    locale: z.enum(SUPPORTED_LOCALES),
  }),
]);

/** From `GET /api/decks/[id]/builds`: the main build the player saw. */
const mainFingerprint = z.string().regex(/^[0-9a-f]{64}$/);

/** Body of POST /api/decks/[id]/builds. */
export const createBuildSchema = z.strictObject({
  name,
  description: description.default(null),
  targetBracket: bracket.default(null),
  manualBracket: bracket.default(null),
  source,
  mainFingerprint,
});

/** Body of PATCH /api/decks/[id]/builds/[buildId]: the details or the mark to change, at least one. */
export const editBuildSchema = z
  .strictObject({
    name: name.optional(),
    description: description.optional(),
    targetBracket: bracket.optional(),
    manualBracket: bracket.optional(),
    /** Kept beside the main build: its copies add to the deck's (I-55 8.2). */
    assembledSeparately: z.boolean().optional(),
    /** Who sees it (I-55 9.1). */
    visibility: z.enum(BUILD_VISIBILITIES).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Nothing to change");

const lineName = z.string().trim().min(1).max(200);
const lineZone = z.enum(VALID_ZONES);

/** A card among the lines of a build: `setSlot` is what fills the command zone. */
const lineCard = z.strictObject({
  ...addCardSchema.shape,
  isCommander: z.literal(false).default(false),
  isPartner: z.literal(false).default(false),
  category: addCardSchema.shape.category.refine(
    (category) => category !== "commander" && category !== "companion",
    "Not a card of the command zone"
  ),
});

const setLine = z
  .strictObject({
    kind: z.literal("setLine"),
    name: lineName,
    zone: lineZone,
    quantity: z.number().int().min(0).max(MAX_COPIES_PER_LINE),
    card: lineCard.nullable(),
  })
  // Else the copy limit (CR 903.5b) would be read on one name and the other stored.
  .refine(
    ({ name, zone, card }) =>
      card === null || lineKey(card.name, zone) === lineKey(name, zone),
    "The card is not the one the line names"
  );

const setSlot = z
  .strictObject({
    kind: z.literal("setSlot"),
    slot: commandSlotSchema,
    card: z
      .strictObject({
        ...addCardSchema.shape,
        quantity: z.literal(1),
        zone: z.literal("main"),
      })
      .nullable(),
  })
  // Else the build would show the card in one slot and store it in another.
  .refine(
    ({ slot, card }) => card === null || rowFillsCommandSlot(card, slot),
    "The card is not flagged for this slot"
  );

const singleEdits = [
  setLine,
  z.strictObject({
    kind: z.literal("followMainLine"),
    name: lineName,
    zone: lineZone,
  }),
  setSlot,
  z.strictObject({
    kind: z.literal("followMainSlot"),
    slot: commandSlotSchema,
  }),
] as const;

const buildEdit = z.discriminatedUnion("kind", [
  ...singleEdits,
  z.strictObject({
    kind: z.literal("together"),
    edits: z
      .array(z.discriminatedUnion("kind", singleEdits))
      .min(1)
      .max(MAX_EDITS_TOGETHER),
  }),
]);

/** Body of PATCH /api/decks/[id]/builds/[buildId]/cards. */
export const editBuildCardsSchema = z.strictObject({
  mainFingerprint,
  edits: z
    .array(buildEdit)
    .min(1)
    .max(MAX_EDITS_PER_WRITE)
    // One group may hold as much as a request may: a second one would double the work.
    .refine(
      (edits) =>
        edits.length === 1 || edits.every(({ kind }) => kind !== "together"),
      "Edits made together are sent alone"
    ),
});

/** The line or the slot of a change set aside. */
const place = z.union([
  z.strictObject({ name: lineName, zone: lineZone }),
  z.strictObject({ slot: commandSlotSchema }),
]);

const reviewDecision = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("keepMine"), place }),
  z.strictObject({ kind: z.literal("takeMain"), place }),
  z.strictObject({
    kind: z.literal("edit"),
    edit: z.discriminatedUnion("kind", [setLine, setSlot]),
  }),
]);

/**
 * Body of POST /api/decks/[id]/builds/[buildId]/review: choices on the changes set aside, or the
 * word that the main build was reviewed.
 */
export const reviewBuildSchema = z.union([
  z.strictObject({
    mainFingerprint,
    decisions: z.array(reviewDecision).min(1).max(MAX_CHANGES_PER_BUILD),
  }),
  z.strictObject({ mainFingerprint, reviewed: z.literal(true) }),
]);

/** From `GET /api/decks/[id]/build-cards`: every list the player saw in the preview. */
const listsFingerprint = z.string().regex(/^[0-9a-f]{64}$/);

/** Body of POST /api/decks/[id]/builds/[buildId]/promote: changes to give, or a promotion to undo. */
export const promoteChangesSchema = z.union([
  z.strictObject({
    listsFingerprint,
    places: z.array(place).min(1).max(MAX_CHANGES_PER_BUILD),
  }),
  z.strictObject({ listsFingerprint, undo: z.string().min(1).max(100) }),
]);

/** Body of POST /api/decks/[id]/builds/[buildId]/make-main. */
export const makeMainSchema = z.strictObject({
  listsFingerprint,
  /** Names the build that keeps the old main build, in the player's language. */
  previousName: name,
});
