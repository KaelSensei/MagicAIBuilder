/**
 * What the deck rules refuse of an edit of a build: a card past its copies, a command zone that
 * cannot be.
 *
 * Deck building, pure. Both judge the build the edits leave, against the one before them and the
 * main build: what was so already stays.
 *
 * @module deck/builds/build-edit-rules
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import {
  companionRefusalIn,
  detectCompanionConditionFromDeckCard,
} from "@/lib/deck/companion";
import { storedCopyLimitDeck } from "@/lib/deck/copy-limit-write";
import {
  copiesCountedFor,
  type CountedCopiesDeck,
} from "@/lib/deck/counted-copies";
import { sameCard } from "@/lib/deck/deck-build";
import {
  getFormatConfig,
  isDeckFormat,
  type DeckFormat,
} from "@/lib/deck/formats";
import { deckCopyLimit } from "@/lib/deck/multiples";
import { pairCommanders } from "@/lib/deck/pairing";
import {
  placeOf,
  subjectOf,
  type EditableBuild,
  type RefusedEdit,
  type SingleBuildEdit,
} from "./build-edit";
import { buildListOf } from "./build-rows";
import { buildView, type BuildView } from "./build-view";

const slotIn = (view: BuildView, wanted: CommandSlot) =>
  view.slots.find(({ slot }) => slot === wanted);

const nameIn = (view: BuildView, slot: CommandSlot): string | null =>
  slotIn(view, slot)?.name ?? null;

/** A build before and after its edits. */
export interface EditedBuild {
  readonly build: EditableBuild;
  readonly before: BuildView;
  readonly after: BuildView;
}

/**
 * Whether edits seat cards the rules keep out of the command zone, as the main build's editor
 * decides it. A pair or a companion the main build has is reported elsewhere, never refused.
 */
export function commandZoneRefusal(
  edited: EditedBuild,
  steps: readonly SingleBuildEdit[]
): RefusedEdit | null {
  const { format } = edited.build;
  if (!steps.some((step) => "slot" in step) || !isDeckFormat(format)) {
    return null;
  }
  return pairRefusal(edited, format) ?? companionRefusal(edited, format);
}

function pairRefusal(
  { before, after }: EditedBuild,
  format: DeckFormat
): RefusedEdit | null {
  const commander = slotIn(after, "commander")?.card;
  const partner = slotIn(after, "partner")?.card;
  const isNewPair = (["commander", "partner"] as const).some(
    (slot) => nameIn(after, slot) !== nameIn(before, slot)
  );
  // CR 903.3: outside the Commander variants nobody leads. CR 702.124: the partner joins only
  // through a partner ability both allow.
  const isRefused =
    getFormatConfig(format).hasCommander &&
    isNewPair &&
    commander &&
    partner &&
    !pairCommanders(commander, partner);
  return isRefused ? { reason: "no-pair", subject: partner.name } : null;
}

function companionRefusal(
  { build: { main }, before, after }: EditedBuild,
  format: DeckFormat
): RefusedEdit | null {
  const companion = slotIn(after, "companion")?.card;
  if (
    !companion ||
    nameIn(after, "companion") === nameIn(before, "companion") ||
    sameCard(companion.name, buildListOf(main).commandZone.companion)
  ) {
    return null;
  }
  // CR 702.139a: only a card with the companion ability; CR 702.139b: its condition reads a deck
  // that includes the commander, where the format has one.
  const isAllowed =
    detectCompanionConditionFromDeckCard(companion) !== null &&
    companionRefusalIn(format, companion) === null &&
    (!getFormatConfig(format).hasCommander ||
      nameIn(after, "commander") !== null);
  return isAllowed ? null : { reason: "no-companion", subject: companion.name };
}

/** A build as the copy limit counts it. */
const countedDeck = (view: BuildView): CountedCopiesDeck => {
  const inSlot = (slot: CommandSlot) => {
    const name = nameIn(view, slot);
    return name === null ? null : { name };
  };
  return {
    commander: inSlot("commander"),
    partner: inSlot("partner"),
    cards: view.lines.map(({ card }) => card),
  };
};

/**
 * Whether edits take a card past the copies the deck may hold (CR 100.2a, CR 903.5b), counted as
 * the main build's editor counts them. A list already past it, in the main build or in the build
 * itself, may stay as it is or lose copies.
 */
export function copyLimitRefusal(
  { build: { main, format }, before, after }: EditedBuild,
  steps: readonly SingleBuildEdit[]
): RefusedEdit | null {
  const deck = countedDeck(after);
  const earlier = [before, buildView({ main, changes: [] })].map(countedDeck);
  const cardAt = new Map(after.lines.map(({ key, card }) => [key, card]));
  const cardNamed = new Map(after.lines.map(({ card }) => [card.name, card]));
  const rule = storedCopyLimitDeck({
    format,
    commandZoneNames: [deck.commander, deck.partner].flatMap(
      (held) => held?.name ?? []
    ),
  });
  const isPast = (step: SingleBuildEdit): boolean => {
    const isSlot = "slot" in step;
    const zone = isSlot ? "main" : step.zone;
    const name = isSlot
      ? nameIn(after, step.slot)
      : cardAt.get(placeOf(step))?.name;
    const card = name ? cardNamed.get(name) : undefined;
    if (!card) return false;
    const copies = copiesCountedFor(deck, card.name, zone);
    return (
      copies > deckCopyLimit(card, rule) &&
      earlier.every((held) => copies > copiesCountedFor(held, card.name, zone))
    );
  };
  const past = steps.find(isPast);
  return past ? { reason: "copy-limit", subject: subjectOf(past) } : null;
}
