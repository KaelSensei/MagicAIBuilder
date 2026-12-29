/**
 * The command zone of a bulk edit: commander, partner and companion.
 *
 * Each slot is compared with the name the edited text gives it, so a slot the
 * player left alone keeps its row and printing. A changed zone is resolved
 * with the rules the editor applies when the slots are filled by hand.
 *
 * @module deck/bulk-edit-command-zone
 */
import { getFormatConfig, type DeckFormat } from "./formats";
import type { ImportResult } from "./import";
import type { CommanderPairingType, Deck, DeckCard } from "./types";
import { detectPairingType, pairCommanders, pairingCardOf } from "./pairing";
import { formatStanding } from "./format-standing";
import { companionRefusalIn, isScryfallCompanionCard } from "./companion";
import type { CompanionRefusal } from "./deck-warning";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";

/** The three command-zone slots a decklist names. */
export type CommandSlot = "commander" | "partner" | "companion";

/** Every command-zone slot, in the order a decklist lists them. */
export const COMMAND_SLOTS: readonly CommandSlot[] = [
  "commander",
  "partner",
  "companion",
];

/** The slots whose card leads the deck: a companion is no commander (CR 702.139a). */
const COMMANDER_SLOTS = [
  "commander",
  "partner",
] as const satisfies readonly CommandSlot[];

/** The flags that mark a stored row as filling a slot, as the deck loader reads them. */
export const COMMAND_SLOT_ROWS: Readonly<
  Record<
    CommandSlot,
    {
      readonly isCommander?: boolean;
      readonly isPartner?: boolean;
      readonly category?: "companion";
    }
  >
> = {
  commander: { isCommander: true, isPartner: false },
  partner: { isPartner: true },
  companion: { isCommander: false, isPartner: false, category: "companion" },
};

/** The fields of a stored deck row that place it in a command-zone slot. */
export interface CommandSlotFlags {
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly category: string;
}

/**
 * Whether a stored row fills a command-zone slot: it carries every flag
 * `COMMAND_SLOT_ROWS` names for that slot. The server clears a slot with the
 * same flags (`deleteMany`), so a fake and the browser agree with it.
 *
 * @param row - the flags of a stored row
 * @param slot - the slot to test
 * @returns true when the row fills the slot
 */
export function rowFillsCommandSlot(
  row: CommandSlotFlags,
  slot: CommandSlot
): boolean {
  const role = COMMAND_SLOT_ROWS[slot];
  return (
    (role.isCommander === undefined || role.isCommander === row.isCommander) &&
    (role.isPartner === undefined || role.isPartner === row.isPartner) &&
    (role.category === undefined || role.category === row.category)
  );
}

/**
 * The command-zone slot a stored row fills, by the flags `COMMAND_SLOT_ROWS`
 * names. The three slots' flags never overlap, so a row fills at most one:
 * `isPartner` alone makes a partner, even without `isCommander`.
 *
 * @param row - the flags of a stored row
 * @returns the slot, or null for a row of the deck itself
 */
export function commandSlotOf(row: CommandSlotFlags): CommandSlot | null {
  return COMMAND_SLOTS.find((slot) => rowFillsCommandSlot(row, slot)) ?? null;
}

/**
 * The deck's record of the printing in each command-zone slot: `Deck.commanderId`, `partnerId` and
 * `companionId` hold what the slot's row holds, so a row that changes printing changes them too.
 *
 * @param rows - stored rows
 * @returns the field of each slot one of the rows fills; no key for any other slot
 */
export function commandSlotIdsOf(
  rows: readonly (CommandSlotFlags & { readonly scryfallId: string })[]
): Partial<Record<`${CommandSlot}Id`, string>> {
  return Object.fromEntries(
    rows.flatMap((row) => {
      const slot = commandSlotOf(row);
      return slot ? [[`${slot}Id`, row.scryfallId]] : [];
    })
  );
}

/**
 * The rows a reader sees beside the list: the commander, its partner and the
 * companion, in that order, whatever the order of the rows.
 *
 * CR 702.139a: a companion starts the game outside the deck, so no category of
 * the list holds it and the page has to show it here.
 *
 * @param rows - the stored rows of a deck
 * @returns the first row of each filled slot
 */
export function commandZoneRowsOf<Row extends CommandSlotFlags>(
  rows: readonly Row[]
): readonly Row[] {
  return COMMAND_SLOTS.flatMap(
    (slot) => rows.find((row) => rowFillsCommandSlot(row, slot)) ?? []
  );
}

/**
 * Whether a stored row is one of the deck's commanders: the commander or its
 * partner. The same rows as `commandSlotOf` puts in those two slots; neither
 * slot reads the category, so the flags alone decide.
 *
 * CR 702.124a: a partner is a second commander. CR 903.4: the commanders'
 * colour identity bounds the deck. CR 702.139a: a companion is not a commander.
 *
 * @param row - the commander and partner flags of a stored row
 * @returns true for a commander or partner row
 */
export function isCommanderRow(
  row: Pick<CommandSlotFlags, "isCommander" | "isPartner">
): boolean {
  return row.isCommander || row.isPartner;
}

/** How the edited text leaves one command-zone slot. */
export type CommandSlotEdit =
  | { readonly kind: "keep"; readonly card: DeckCard }
  | { readonly kind: "empty" }
  | {
      readonly kind: "replace";
      readonly name: string;
      /** The card in the printing the text names; absent when it names none. */
      readonly printing?: ScryfallCard;
    };

/** The card in the printing the text names for each slot, where it names one. */
export type CommandSlotPrintings = Readonly<
  Partial<Record<CommandSlot, ScryfallCard>>
>;

/** The edited command zone, slot by slot. */
export type CommandZoneEdit = Readonly<Record<CommandSlot, CommandSlotEdit>>;

/** A card entering a command-zone slot. */
export interface CommandCardAddition {
  readonly card: ScryfallCard;
  readonly slot: CommandSlot;
  /** `explicit` when the text names the card's printing; the player's rule decides when omitted. */
  readonly printing?: "explicit";
}

/** The deck fields that record the command zone. */
export interface CommandZonePatch {
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  readonly pairingType: CommanderPairingType;
}

/** A changed command zone: the slots to empty, the rows to create, the deck fields to write. */
export interface CommandZoneChange {
  /**
   * Slots whose rows are removed, matched by role rather than by row id: a
   * commander picked by hand is known to the editor only by its printing.
   */
  readonly clearedSlots: readonly CommandSlot[];
  readonly cards: readonly CommandCardAddition[];
  readonly patch: CommandZonePatch;
}

/**
 * Why a companion line is refused: the format does not take the card, the card has no Companion
 * ability (CR 702.139a), or the list of a commander format names no commander, whose card its rule
 * reads (CR 702.139b).
 */
export type InvalidCompanionReason =
  CompanionRefusal["kind"] | "notCompanion" | "noCommander";

/** Why an edited list cannot be saved as written. */
export type BulkEditRejection =
  | { readonly status: "unknownCards"; readonly names: readonly string[] }
  /** Lines as the player wrote them, `Sol Ring (C21) 999`: their card exists, not their printing. */
  | { readonly status: "unknownPrintings"; readonly lines: readonly string[] }
  /** The format bans the card as commander only; its main deck may hold it. */
  | { readonly status: "bannedAsCommander"; readonly name: string }
  | { readonly status: "invalidPartner"; readonly name: string }
  | {
      readonly status: "invalidCompanion";
      readonly name: string;
      readonly reason: InvalidCompanionReason;
    };

/**
 * Compares one command-zone slot with the name the edited text gives it.
 *
 * @param current - the card the slot holds now
 * @param wanted - the name the text puts there, if any
 * @param printing - the card in the printing the text names, if any
 * @returns the slot's edit
 */
function planCommandSlot(
  current: DeckCard | null,
  wanted: string | null,
  printing: ScryfallCard | undefined
): CommandSlotEdit {
  if (wanted === null) return { kind: "empty" };
  if (
    current &&
    normalizeImportedName(current.name) === normalizeImportedName(wanted)
  ) {
    return { kind: "keep", card: current };
  }
  return { kind: "replace", name: wanted, ...(printing && { printing }) };
}

/**
 * Plans the command zone slot by slot. A kept card that changes printing is no change of the zone:
 * its row changes in place, as any other row does.
 *
 * @param deck - the deck the text was exported from
 * @param parsed - the edited decklist
 * @param printings - the printings its command-zone lines name
 * @returns the zone edit, or null when no slot changes
 */
export function planCommandZone(
  deck: Pick<Deck, CommandSlot>,
  parsed: Pick<ImportResult, CommandSlot>,
  printings: CommandSlotPrintings = {}
): CommandZoneEdit | null {
  const planned = (slot: CommandSlot) =>
    planCommandSlot(deck[slot], parsed[slot], printings[slot]);
  const edit: CommandZoneEdit = {
    commander: planned("commander"),
    partner: planned("partner"),
    companion: planned("companion"),
  };
  const changed = COMMAND_SLOTS.some((slot) =>
    edit[slot].kind === "empty"
      ? deck[slot] !== null
      : edit[slot].kind === "replace"
  );
  return changed ? edit : null;
}

/**
 * The name a command-zone slot ends up holding.
 *
 * @param edit - the slot's edit
 * @returns the card name, or null for an empty slot
 */
export function slotName(edit: CommandSlotEdit): string | null {
  switch (edit.kind) {
    case "keep":
      return edit.card.name;
    case "replace":
      return edit.name;
    case "empty":
      return null;
    default: {
      const exhaustive: never = edit;
      return exhaustive;
    }
  }
}

/**
 * Why a card may not newly fill the companion slot, by the rules the editor
 * applies when a companion is picked directly.
 *
 * @param card - the looked-up companion
 * @param format - the deck's format
 * @returns the reason, or null for a card the slot takes
 */
function newCompanionRefusal(
  card: ScryfallCard,
  format: DeckFormat
): InvalidCompanionReason | null {
  if (!isScryfallCompanionCard(card)) return "notCompanion";
  return companionRefusalIn(format, card)?.kind ?? null;
}

/** The looked-up card for every filled command-zone slot. */
type CommandZoneCards = Readonly<Record<CommandSlot, ScryfallCard | undefined>>;

/**
 * The first commander or partner the edit seats that the format bans as commander only (I-42
 * requirement 3.3). One the deck already has is reported by the legality panel, never refused.
 */
function newlySeatedBannedCard(
  zone: CommandZoneEdit,
  cards: CommandZoneCards,
  format: DeckFormat
): ScryfallCard | undefined {
  return COMMANDER_SLOTS.filter((slot) => zone[slot].kind === "replace")
    .flatMap((slot) => cards[slot] ?? [])
    .find(
      (card) => formatStanding(format, card.legalities) === "notAsCommander"
    );
}

/**
 * Applies the rules the editor enforces when the command zone is filled by hand.
 *
 * @param zone - the edited command zone
 * @param cards - the looked-up card of each filled slot
 * @param format - the deck's format
 * @returns why the zone is refused, or null when it is valid
 */
function commandZoneRejection(
  zone: CommandZoneEdit,
  cards: CommandZoneCards,
  format: DeckFormat
): BulkEditRejection | null {
  const { commander, partner, companion } = cards;
  const banned = newlySeatedBannedCard(zone, cards, format);
  if (banned) return { status: "bannedAsCommander", name: banned.name };
  // CR 903.3: outside the Commander variants nobody leads, pairs with a
  // commander, or is waited for by a companion.
  const { hasCommander } = getFormatConfig(format);
  // CR 702.124: the partner joins only through a partner ability both allow.
  if (
    hasCommander &&
    commander &&
    partner &&
    !pairCommanders(pairingCardOf(commander), pairingCardOf(partner))
  ) {
    return { status: "invalidPartner", name: partner.name };
  }
  if (!companion) return null;
  // A companion the deck already holds is warned about, never refused.
  const reason =
    (zone.companion.kind === "replace"
      ? newCompanionRefusal(companion, format)
      : null) ?? (hasCommander && !commander ? "noCommander" : null);
  return reason && { status: "invalidCompanion", name: companion.name, reason };
}

/**
 * The pairing a command zone records: the one a pair uses, or the slot a lone
 * card opens, as when a commander and partner are picked one after the other.
 *
 * @param cards - the looked-up card of each filled slot
 * @returns the pairing type to save
 */
function zonePairingType(cards: CommandZoneCards): CommanderPairingType {
  const commander = cards.commander ? pairingCardOf(cards.commander) : null;
  const partner = cards.partner ? pairingCardOf(cards.partner) : null;
  if (commander && partner) return pairCommanders(commander, partner) ?? "none";
  const lone = commander ?? partner;
  return lone ? detectPairingType(lone) : "none";
}

/**
 * The deck fields recording an edited command zone.
 *
 * A kept slot keeps the printing it already had.
 *
 * @param zone - the edited command zone
 * @param cards - the looked-up card of each filled slot
 * @returns the fields to write
 */
function commandZonePatch(
  zone: CommandZoneEdit,
  cards: CommandZoneCards
): CommandZonePatch {
  const printingId = (slot: CommandSlot): string | null => {
    const edit = zone[slot];
    if (edit.kind === "keep") return edit.card.scryfallId ?? edit.card.id;
    return cards[slot]?.id ?? null;
  };
  return {
    commanderId: printingId("commander"),
    commanderName: cards.commander?.name ?? null,
    partnerId: printingId("partner"),
    companionId: printingId("companion"),
    pairingType: zonePairingType(cards),
  };
}

/**
 * Resolves the edited command zone into rows to add and deck fields to write.
 *
 * @param zone - the edited command zone
 * @param cardsByName - looked-up cards keyed by normalized name
 * @param format - the deck's format
 * @returns the zone change, or why it cannot be saved
 */
export function resolveCommandZone(
  zone: CommandZoneEdit,
  cardsByName: ReadonlyMap<string, ScryfallCard>,
  format: DeckFormat
): ({ readonly status: "ready" } & CommandZoneChange) | BulkEditRejection {
  const unknown: string[] = [];
  const lookUp = (slot: CommandSlot): ScryfallCard | undefined => {
    const edit = zone[slot];
    if (edit.kind === "replace" && edit.printing) return edit.printing;
    const name = slotName(edit);
    if (name === null) return undefined;
    const card = cardsByName.get(normalizeImportedName(name));
    if (!card) unknown.push(name);
    return card;
  };
  const cards: CommandZoneCards = {
    commander: lookUp("commander"),
    partner: lookUp("partner"),
    companion: lookUp("companion"),
  };
  if (unknown.length > 0) return { status: "unknownCards", names: unknown };

  const rejection = commandZoneRejection(zone, cards, format);
  if (rejection) return rejection;
  return {
    status: "ready",
    clearedSlots: COMMAND_SLOTS.filter((slot) => zone[slot].kind !== "keep"),
    cards: COMMAND_SLOTS.flatMap((slot) => {
      const card = cards[slot];
      const edit = zone[slot];
      if (edit.kind !== "replace" || !card) return [];
      return [
        { card, slot, ...(edit.printing && { printing: "explicit" as const }) },
      ];
    }),
    patch: commandZonePatch(zone, cards),
  };
}
