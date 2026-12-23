/**
 * The written form of a saved game follows the game: a field, a log line or a card property added
 * to the engine must be added here too, or it would be lost or refused without a word.
 */
import { describe, expect, expectTypeOf, it } from "vitest";
import type { z } from "zod";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import type {
  BattlefieldCard,
  PlaytestActionLogEntry,
  PlaytestLogMessage,
} from "./engine";
import {
  readSavedGame,
  savedCardSchema,
  savedGameText,
  savedLogEntrySchema,
  savedLogMessageSchema,
  savedPermanentSchema,
} from "./saved-game-text";
import { aSavedGame } from "./testing/saved-game-samples";

/** What reading back the written text gives. */
function writtenAndRead(game: ReturnType<typeof aSavedGame>) {
  const text = savedGameText(game);
  return text === null ? null : readSavedGame(text);
}

/** One message of each shape the log can hold. */
const MESSAGES: readonly PlaytestLogMessage[] = [
  { key: "note", params: { text: "Two lands short" } },
  { key: "startedWithChosenCards", params: { cards: ["Opt"] } },
  { key: "freeMulligan" },
  { key: "mulligan", params: { toBottom: 1 } },
  { key: "bottomed", params: { cards: ["Opt", "Shock"] } },
  { key: "tappedPermanents", params: { cards: ["Opt"] } },
  { key: "untappedPermanents", params: { cards: ["Opt"] } },
  { key: "movedPermanents", params: { cards: ["Opt"], to: "exile" } },
  { key: "putFromLibrary", params: { cards: ["Opt"], to: "hand" } },
  {
    key: "putFromLibraryAndShuffled",
    params: { cards: ["Opt"], to: "battlefield" },
  },
  { key: "drewCard" },
  { key: "drewFirstTurnCard" },
  { key: "untappedAll" },
  { key: "libraryShuffled" },
  { key: "gotCitysBlessing" },
  { key: "becameMonarch" },
  { key: "opponentBecameMonarch" },
  { key: "tookInitiative" },
  { key: "opponentTookInitiative" },
  { key: "startedTurn", params: { turn: 2 } },
  { key: "startedTurnAndDrew", params: { turn: 2 } },
  { key: "advancedToPhase", params: { phase: "Combat" } },
  { key: "tapped", params: { card: "Opt" } },
  { key: "untapped", params: { card: "Opt" } },
  { key: "createdCopy", params: { card: "Opt" } },
  { key: "created", params: { card: "Opt" } },
  { key: "counterAdded", params: { card: "Opt" } },
  { key: "counterRemoved", params: { card: "Opt" } },
  { key: "removedCopy", params: { card: "Opt" } },
  { key: "castFromCommandZone", params: { card: "Opt" } },
  { key: "returnedToCommandZone", params: { card: "Opt" } },
  { key: "moved", params: { card: "Opt", from: "command", to: "library" } },
  { key: "rolledDie", params: { sides: 20, result: 3 } },
  { key: "lostLife", params: { amount: 3 } },
  { key: "gainedLife", params: { amount: 3 } },
  { key: "producedMana", params: { amount: 3 } },
  { key: "lostLifeTo", params: { amount: 3, cause: "Goblin" } },
  {
    key: "commanderDamage",
    params: { card: "Opt", amount: 3, opponent: 1, total: 9 },
  },
  {
    key: "playerCountersGained",
    params: { counter: "poison", count: 1, total: 2 },
  },
  {
    key: "playerCountersLost",
    params: { counter: "energy", count: 1, total: 2 },
  },
  { key: "dayNightBegan", params: { to: "day" } },
  { key: "dayNightSwapped", params: { to: "night" } },
  { key: "ringTempted", params: { total: 1 } },
];

describe("the written form of a saved game", () => {
  it("keeps every kind of log line as it was", () => {
    const { engine, ...game } = aSavedGame();
    const actionLog = MESSAGES.map(
      (message, index): PlaytestActionLogEntry => ({
        id: index + 1,
        turn: 2,
        phase: "Main1",
        message,
      })
    );
    const saved = { ...game, engine: { ...engine, actionLog } };

    expect(writtenAndRead(saved)).toEqual(saved);
  });

  it("keeps the evidence of a log line and every property of a card", () => {
    const face = {
      name: "Front",
      manaCost: "{1}",
      typeLine: "Instant",
      oracleText: "Draw a card.",
      imageUri: "https://cards.scryfall.io/front.webp",
      artCropUri: "https://cards.scryfall.io/crop.webp",
    };
    const card = aDeckCard({
      scryfallId: "s-1",
      price: 1.5,
      power: "1",
      toughness: "2",
      isMaybeboard: false,
      layout: "modal_dfc",
      cardFaces: [face, { ...face, name: "Back" }],
      isFlexibleLand: true,
    });
    const { engine, ...game } = aSavedGame();
    const saved = {
      ...game,
      engine: {
        ...engine,
        graveyard: [card],
        exile: [aDeckCard({ id: "exiled" })],
        commanderDamage: [{ opponent: 1, commanderId: "cmd", damage: 9 }],
        actionLog: [
          {
            id: 1,
            turn: 1,
            phase: "Draw",
            message: { key: "drewCard" },
            kind: "draw",
            amount: 1,
            lifeDelta: -2,
            counterDelta: 3,
          },
        ],
      },
    } as const;

    expect(writtenAndRead(saved)).toEqual(saved);
  });

  it("names every property of the types it writes down, but the private note", () => {
    expectTypeOf<keyof z.infer<typeof savedCardSchema>>().toEqualTypeOf<
      Exclude<keyof DeckCard, "notes">
    >();
    expectTypeOf<keyof z.infer<typeof savedPermanentSchema>>().toEqualTypeOf<
      Exclude<keyof BattlefieldCard, "notes">
    >();
    expectTypeOf<keyof z.infer<typeof savedLogEntrySchema>>().toEqualTypeOf<
      keyof PlaytestActionLogEntry
    >();
    expectTypeOf<z.infer<typeof savedLogMessageSchema>["key"]>().toEqualTypeOf<
      PlaytestLogMessage["key"]
    >();
    expect(new Set(MESSAGES.map(({ key }) => key)).size).toBe(MESSAGES.length);
  });
});
