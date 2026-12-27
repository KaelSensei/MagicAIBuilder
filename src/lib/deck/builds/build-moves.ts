/**
 * What the player asks for with one press on a line or on a command-zone slot of a build: another
 * zone, a seat in the command zone, an empty slot, the main build's card again (I-55 1.2, 3.3).
 *
 * Deck building, pure. Each answers one edit, so one undo takes it back. Not responsible for whether
 * the build takes the edit (`build-edits.ts`).
 *
 * @module deck/builds/build-moves
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { asCatalogCard } from "@/lib/deck/catalog-card";
import { isCommanderEligible } from "@/lib/deck/commander-eligibility";
import {
  companionRefusalIn,
  detectCompanionConditionFromDeckCard,
} from "@/lib/deck/companion";
import { getFormatConfig, isDeckFormat } from "@/lib/deck/formats";
import { MAX_QUANTITY } from "@/lib/deck/import";
import { pairCommanders } from "@/lib/deck/pairing";
import type { DeckZone } from "@/lib/deck/types";
import { deckCardOf } from "./build-deck";
import type { BuildEdit, SingleBuildEdit } from "./build-edit";
import type { BuildCard } from "./build-rows";
import type { BuildCards, BuildView } from "./build-view";

/** The card flagged as the row of a command-zone slot, which holds one copy. */
export const inSlot = (card: BuildCard, slot: CommandSlot): BuildCard => ({
  ...card,
  quantity: 1,
  zone: "main",
  category: slot === "companion" ? "companion" : "commander",
  isCommander: slot !== "companion",
  isPartner: slot === "partner",
});

const cardIn = (view: BuildView, wanted: CommandSlot): BuildCard | null =>
  view.slots.find(({ slot }) => slot === wanted)?.card ?? null;

const together = (
  first: SingleBuildEdit,
  ...others: readonly SingleBuildEdit[]
): BuildEdit =>
  others.length === 0 ? first : { kind: "together", edits: [first, ...others] };

/**
 * Moves every copy of a line to another zone, or as many as a line holds.
 *
 * @param card - the line's card, with its copies
 */
export function movedLine(
  view: BuildView,
  card: BuildCard,
  to: DeckZone
): BuildEdit {
  const { name, zone } = card;
  const key = lineKey(name, to);
  const there = view.lines.find((line) => line.key === key)?.card;
  const held = there?.quantity ?? 0;
  const quantity = Math.min(MAX_QUANTITY, held + card.quantity);
  return together(
    {
      kind: "setLine",
      name,
      zone,
      quantity: held + card.quantity - quantity,
      card: null,
    },
    {
      kind: "setLine",
      name,
      zone: to,
      quantity,
      // A line has one printing (I-55 1.3): the copies join the one already there.
      card: there ? null : { ...card, zone: to, quantity },
    }
  );
}

/**
 * The slots a card of the build may take, by the rules the main build's editor offers them with.
 *
 * @returns none for most cards
 */
export function slotsOpenTo(
  format: string,
  view: BuildView,
  card: BuildCard
): readonly CommandSlot[] {
  const known = isDeckFormat(format) ? format : "commander";
  const { hasCommander } = getFormatConfig(known);
  const commander = cardIn(view, "commander");
  // CR 903.3: who may lead; CR 702.124: who may join; CR 702.139: who may wait outside.
  const isOpen: Record<CommandSlot, boolean> = {
    commander:
      hasCommander && isCommanderEligible(asCatalogCard(deckCardOf(card, ""))),
    partner:
      hasCommander &&
      commander !== null &&
      pairCommanders(commander, card) !== null,
    companion:
      detectCompanionConditionFromDeckCard(card) !== null &&
      companionRefusalIn(known, card) === null &&
      (!hasCommander || commander !== null),
  };
  return (["commander", "partner", "companion"] as const).filter(
    (slot) => isOpen[slot]
  );
}

/**
 * Seats a card of the build in a slot, out of its line. As in the main build, the card there before
 * leaves the build, and so does a partner the new commander cannot lead with (CR 702.124).
 */
export function seated(
  view: BuildView,
  card: BuildCard,
  slot: CommandSlot
): BuildEdit {
  const { name, zone } = card;
  const partner = cardIn(view, "partner");
  const isPartnerLeft =
    slot === "commander" &&
    partner !== null &&
    pairCommanders(card, partner) === null;
  return together(
    { kind: "setLine", name, zone, quantity: 0, card: null },
    { kind: "setSlot", slot, card: inSlot(card, slot) },
    ...(isPartnerLeft ? [emptied("partner")] : [])
  );
}

const emptied = (slot: CommandSlot): SingleBuildEdit => ({
  kind: "setSlot",
  slot,
  card: null,
});

/** Empties a slot; without a commander, the partner leaves too, as in the main build. */
export const emptiedSlot = (view: BuildView, slot: CommandSlot): BuildEdit =>
  together(
    emptied(slot),
    ...(slot === "commander" && cardIn(view, "partner")
      ? [emptied("partner")]
      : [])
  );

/**
 * Lets a slot follow the main build again. The build's own partner stays only if it can lead with
 * the main build's commander; else its slot follows too.
 */
export function followedSlot(
  { main }: BuildCards,
  view: BuildView,
  slot: CommandSlot
): BuildEdit {
  const commander = main.find((row) => commandSlotOf(row) === "commander");
  const partner = cardIn(view, "partner");
  const isPartnerLeft =
    slot === "commander" &&
    partner !== null &&
    (!commander || pairCommanders(commander, partner) === null);
  return together(
    { kind: "followMainSlot", slot },
    ...(isPartnerLeft
      ? [{ kind: "followMainSlot", slot: "partner" } as const]
      : [])
  );
}
