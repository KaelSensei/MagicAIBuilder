/**
 * What an undo of a command-zone change holds, and the edit that takes it back.
 *
 * Deck building, pure. The store records an entry once a commander or partner change is saved,
 * and sends the edit of {@link commandZoneEditOf} to take it back. Not responsible for: the
 * rollback of a change whose save failed (`commander-save-recovery.ts`), or the companion, which
 * no entry covers.
 *
 * @module deck/command-zone-undo
 */
import type { CommandZoneEdit } from "./command-zone-change";
import type { CommandZone } from "./commander-save-recovery";
import type { DeckCard } from "./types";

/** One change of the commander, the partner, or both: one entry of the undo stack. */
export interface CommandZoneChange {
  readonly type: "SET_COMMAND_ZONE";
  readonly deckId: string;
  readonly from: CommandZone;
  readonly to: CommandZone;
  /** The card of the list that became the commander, which an undo puts back in the list. */
  readonly promoted?: DeckCard;
}

/** The printing a command-zone card stands for; its row id changes with every save. */
function printingOf(card: DeckCard): string {
  return card.scryfallId ?? card.id;
}

/** The card as a slot takes it before it is saved: addressed by its printing, not by its old row. */
function unsaved(card: DeckCard | null): DeckCard | null {
  return card && { ...card, id: printingOf(card) };
}

/**
 * Whether two command zones hold the same cards. Cards are compared by name: a new printing of
 * the commander is still the same commander.
 */
export function holdsSameCards(left: CommandZone, right: CommandZone): boolean {
  return (
    left.commander?.name === right.commander?.name &&
    left.partner?.name === right.partner?.name
  );
}

/** A zone to put back on screen, its cards ready to receive their new row ids. */
export function zoneToRestore(zone: CommandZone): CommandZone {
  return {
    ...zone,
    commander: unsaved(zone.commander),
    partner: unsaved(zone.partner),
  };
}

/** The one edit that makes the server hold `zone`, whatever its commander and partner were. */
export function commandZoneEditOf({
  commander,
  partner,
  pairingType,
}: CommandZone): CommandZoneEdit {
  return {
    slots: [
      { slot: "commander", card: commander },
      { slot: "partner", card: partner },
    ],
    fields: {
      commanderId: commander && printingOf(commander),
      commanderName: commander?.name ?? null,
      partnerId: partner && printingOf(partner),
      pairingType,
    },
  };
}
