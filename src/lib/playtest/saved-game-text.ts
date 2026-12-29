/**
 * The written form of a saved game: JSON with a version number, checked whole when it is read.
 *
 * Context: playtest, at the browser-storage boundary (`browser-saved-game-store.ts`). A text from
 * another version of the app, cut short or edited by hand gives null, never half a game: the
 * board would fail later, on a card or a log line it does not know.
 * Changing `SavedGame`, or anything it holds, changes this form. A new required field is enough
 * for older games to stop reading; a field that keeps its shape and changes its meaning needs a
 * new `FORM_VERSION`. The private note of a card is left out: the game never shows it, and the
 * text stays in a browser that others may use. Why the deck holds a printing (`printingSource`) is
 * left out too: a game never reads it.
 *
 * @module playtest/saved-game-text
 */

import { z } from "zod";
import { ALL_FORMATS } from "@/lib/deck/formats";
import { CARD_CATEGORIES } from "@/lib/deck/types";
import { PHASES } from "./engine";
import type { SavedGame } from "./saved-game";

/** The form this version of the app writes, and the only one it reads. */
const FORM_VERSION = 1;

// ─── Cards ────────────────────────────────────────────────────────────────
const cardFaceSchema = z.object({
  name: z.string(),
  manaCost: z.string(),
  typeLine: z.string(),
  oracleText: z.string(),
  imageUri: z.string(),
  artCropUri: z.string(),
});

/** A physical card of the game: a `DeckCard` without its private note. */
export const savedCardSchema = z.object({
  id: z.string(),
  scryfallId: z.string().optional(),
  name: z.string(),
  manaCost: z.string(),
  cmc: z.number(),
  typeLine: z.string(),
  oracleText: z.string(),
  colorIdentity: z.array(z.string()),
  isGameChanger: z.boolean(),
  isBanned: z.boolean(),
  price: z.number().nullable(),
  /** Absent from a game saved before cards held it (I-96). */
  priceEur: z.number().nullish(),
  imageUri: z.string(),
  artCropUri: z.string(),
  category: z.enum(CARD_CATEGORIES),
  power: z.string().nullish(),
  toughness: z.string().nullish(),
  quantity: z.number(),
  zone: z.enum(["main", "sideboard", "maybeboard"]),
  isMaybeboard: z.boolean().optional(),
  layout: z.string().optional(),
  cardFaces: z.tuple([cardFaceSchema, cardFaceSchema]).optional(),
  isFlexibleLand: z.boolean().optional(),
});

const cards = z.array(savedCardSchema);

/** A permanent: a card with its state on the battlefield. */
export const savedPermanentSchema = savedCardSchema.extend({
  tapped: z.boolean(),
  counters: z.number(),
  isSessionCopy: z.boolean().optional(),
});

// ─── Action log ───────────────────────────────────────────────────────────
const phase = z.enum(PHASES);
const cardZone = z.enum([
  "hand",
  "library",
  "battlefield",
  "graveyard",
  "exile",
  "command",
]);
const cardParams = z.object({ card: z.string() });
const cardsParams = z.object({ cards: z.array(z.string()) });
const amountParams = z.object({ amount: z.number() });

/** What a log line says: one entry per shape of `PlaytestLogMessage`. */
export const savedLogMessageSchema = z.discriminatedUnion("key", [
  z.object({
    key: z.literal("note"),
    params: z.object({ text: z.string() }),
  }),
  z.object({
    key: z.literal([
      "freeMulligan",
      "drewCard",
      "drewFirstTurnCard",
      "untappedAll",
      "libraryShuffled",
      "gotCitysBlessing",
      "citysBlessingRemoved",
      "dayNightCleared",
      "becameMonarch",
      "opponentBecameMonarch",
      "tookInitiative",
      "opponentTookInitiative",
    ]),
  }),
  z.object({
    key: z.literal("mulligan"),
    params: z.object({ toBottom: z.number() }),
  }),
  z.object({
    key: z.literal([
      "startedWithChosenCards",
      "bottomed",
      "tappedPermanents",
      "untappedPermanents",
    ]),
    params: cardsParams,
  }),
  z.object({
    key: z.literal("movedPermanents"),
    params: cardsParams.extend({
      to: z.enum(["graveyard", "exile", "hand"]),
    }),
  }),
  z.object({
    key: z.literal(["putFromLibrary", "putFromLibraryAndShuffled"]),
    params: cardsParams.extend({ to: z.enum(["battlefield", "hand"]) }),
  }),
  z.object({
    key: z.literal(["startedTurn", "startedTurnAndDrew"]),
    params: z.object({ turn: z.number() }),
  }),
  z.object({
    key: z.literal(["advancedToPhase", "steppedBackToPhase"]),
    params: z.object({ phase }),
  }),
  z.object({
    key: z.literal([
      "tapped",
      "untapped",
      "createdCopy",
      "created",
      "counterAdded",
      "counterRemoved",
      "removedCopy",
      "castFromCommandZone",
      "returnedToCommandZone",
    ]),
    params: cardParams,
  }),
  z.object({
    key: z.literal("moved"),
    params: cardParams.extend({ from: cardZone, to: cardZone }),
  }),
  z.object({
    key: z.literal("rolledDie"),
    params: z.object({ sides: z.number(), result: z.number() }),
  }),
  z.object({
    key: z.literal(["lostLife", "gainedLife", "producedMana"]),
    params: amountParams,
  }),
  z.object({
    key: z.literal("lostLifeTo"),
    params: amountParams.extend({ cause: z.string() }),
  }),
  z.object({
    key: z.literal(["commanderDamage", "commanderDamageCorrected"]),
    params: z.object({
      ...cardParams.shape,
      ...amountParams.shape,
      opponent: z.number(),
      total: z.number(),
    }),
  }),
  z.object({
    key: z.literal(["playerCountersGained", "playerCountersLost"]),
    params: z.object({
      counter: z.enum(["poison", "energy", "experience"]),
      count: z.number(),
      total: z.number(),
    }),
  }),
  z.object({
    key: z.literal(["dayNightBegan", "dayNightSwapped"]),
    params: z.object({ to: z.enum(["day", "night"]) }),
  }),
  z.object({
    key: z.literal(["ringTempted", "ringTemptationRemoved"]),
    params: z.object({ total: z.number() }),
  }),
]);

/** One line of the action log, with the evidence the analysis reads from it. */
export const savedLogEntrySchema = z.object({
  id: z.number(),
  turn: z.number(),
  phase,
  message: savedLogMessageSchema,
  kind: z.enum(["draw", "cardSeen", "mana", "life", "counter"]).optional(),
  amount: z.number().optional(),
  lifeDelta: z.number().optional(),
  counterDelta: z.number().optional(),
});

// ─── Game ─────────────────────────────────────────────────────────────────
const setupSchema = z.object({
  cards,
  commandZone: cards,
  startingLife: z.number(),
  multiplayer: z.boolean(),
  firstMulliganFree: z.boolean(),
  commanderDamageOpponents: z.number(),
  trialCards: cards,
});

const designationsSchema = z.object({
  poison: z.number(),
  energy: z.number(),
  experience: z.number(),
  ringTemptations: z.number(),
  monarch: z.boolean(),
  initiative: z.boolean(),
  dayNight: z.enum(["neither", "day", "night"]),
  citysBlessing: z.boolean(),
});

const engineSchema = z
  .object({
    turn: z.number(),
    phase,
    multiplayer: z.boolean(),
    // Missing from the games saved before a step could be taken back.
    tookFirstTurnDraw: z.boolean().optional(),
    mulliganCount: z.number(),
    firstMulliganFree: z.boolean(),
    cardsToBottom: z.number(),
    lifeTotal: z.number(),
    lifeHistory: z.array(
      z.object({
        turn: z.number(),
        phase,
        timestamp: z.number(),
        delta: z.number(),
        description: z.string(),
      })
    ),
    hand: cards,
    library: cards,
    battlefield: z.array(savedPermanentSchema),
    graveyard: cards,
    exile: cards,
    commandZone: cards,
    commanderIds: z.array(z.string()),
    commanderDamageOpponents: z.number(),
    commanderDamage: z.array(
      z.object({
        opponent: z.number(),
        commanderId: z.string(),
        damage: z.number(),
      })
    ),
    designations: designationsSchema,
    diceRolls: z.array(z.object({ sides: z.number(), result: z.number() })),
    actionLog: z.array(savedLogEntrySchema),
    nextActionId: z.number(),
  })
  // CR 103.5: the cards to bottom are chosen from the hand. A choice the hand cannot settle would
  // hold the whole board, since every other move waits for it.
  .refine((engine) => engine.cardsToBottom <= engine.hand.length)
  // CR 103.8c: a game past the Draw step has taken the turn-1 draw. An older one does not say so,
  // and would owe it again after going back to that step.
  .transform((engine) => ({
    ...engine,
    tookFirstTurnDraw:
      engine.tookFirstTurnDraw ??
      PHASES.indexOf(engine.phase) > PHASES.indexOf("Draw"),
  }));

const savedGameSchema = z.object({
  version: z.literal(FORM_VERSION),
  game: z.object({
    savedAt: z.number(),
    format: z.enum(ALL_FORMATS),
    version: z.object({ snapshotId: z.string(), name: z.string() }).nullable(),
    setup: setupSchema,
    engine: engineSchema,
  }),
});

// ─── Reading and writing ──────────────────────────────────────────────────
/**
 * Writes a game down.
 *
 * @returns the text, or null for a game `readSavedGame` would refuse: better to say now that it
 *   was not saved than when the player comes back for it
 */
export function savedGameText(game: SavedGame): string | null {
  const form = savedGameSchema.safeParse({ version: FORM_VERSION, game });
  return form.success ? JSON.stringify(form.data) : null;
}

/** Reads what `savedGameText` wrote; null for anything else. */
export function readSavedGame(text: string): SavedGame | null {
  const form = savedGameSchema.safeParse(parsedJson(text));
  return form.success ? form.data.game : null;
}

/** The value a JSON text holds, or undefined when the text is not JSON. */
function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
