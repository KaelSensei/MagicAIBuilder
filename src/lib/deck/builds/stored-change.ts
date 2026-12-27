/**
 * A build's change as `DeckBuildChange` stores it.
 *
 * Deck building, pure mapping, both ways. A change of a card the main build lacks carries that
 * card, so that a build resolves without asking Scryfall. A row that cannot be read throws: a build
 * with a change left out would show a list the player did not make.
 *
 * @module deck/builds/stored-change
 */
import { z } from "zod";
import { COMMAND_SLOTS } from "@/lib/deck/bulk-edit-command-zone";
import type { BuildChange } from "@/lib/deck/deck-build";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { VALID_ZONES } from "@/lib/validation/card";
import { buildCardOf, type BuildChangeWithCard } from "./build-rows";

/** The columns of a change, but its id and its build's. */
export interface BuildChangeColumns {
  readonly position: number;
  /** Unique in the build: at most one change per line and per slot (I-55 1.3). */
  readonly lineKey: string;
  readonly zone: string | null;
  readonly slot: string | null;
  readonly cardName: string;
  /** What main held when the change was made; null for nothing. */
  readonly expected: unknown;
  /** What the build holds, with the card main lacks; null for nothing. */
  readonly value: unknown;
}

const lineState = z.object({
  quantity: z.number().int().min(1),
  printing: z.string().nullable(),
});
const slotCard = z.object({ name: z.string().min(1) });
const zone = z.enum(VALID_ZONES);
const slot = z.enum(COMMAND_SLOTS);

/** @param position - the change's place in the build's change set, from 0 */
export function changeColumns(
  { change, card }: BuildChangeWithCard,
  position: number
): BuildChangeColumns {
  const withCard = (value: object) => (card ? { ...value, card } : value);
  if (change.target === "commandSlot") {
    const { expected, value } = change;
    return {
      position,
      lineKey: `commandZone/${change.slot}`,
      zone: null,
      slot: change.slot,
      cardName: value ?? expected ?? "",
      expected: expected === null ? null : { name: expected },
      value: value === null ? null : withCard({ name: value }),
    };
  }
  return {
    position,
    // Not `lineKey()`: PostgreSQL text cannot hold its NUL separator.
    lineKey: `${change.zone}/${normalizeImportedName(change.name)}`,
    zone: change.zone,
    slot: null,
    cardName: change.name,
    expected: change.expected,
    value: change.value && withCard(change.value),
  };
}

/** @throws when a column holds what this code does not know */
export function storedChangeOf(row: BuildChangeColumns): BuildChangeWithCard {
  return { change: changeOf(row), card: cardOf(row.value) };
}

function changeOf(row: BuildChangeColumns): BuildChange {
  if (row.slot !== null) {
    return {
      target: "commandSlot",
      slot: slot.parse(row.slot),
      expected: slotCard.nullable().parse(row.expected)?.name ?? null,
      value: slotCard.nullable().parse(row.value)?.name ?? null,
    };
  }
  return {
    target: "line",
    zone: zone.parse(row.zone),
    name: row.cardName,
    position: row.position,
    expected: lineState.nullable().parse(row.expected),
    value: lineState.nullable().parse(row.value),
  };
}

function cardOf(value: unknown): BuildChangeWithCard["card"] {
  const stored = z
    .object({ card: z.unknown().optional() })
    .nullable()
    .parse(value);
  return stored?.card === undefined ? null : buildCardOf(stored.card);
}
