/**
 * What others read of a build its owner shows with the deck (I-55 9.4): its name, its description,
 * its target bracket, its resolved list and what sets it apart from the main build.
 *
 * Deck building, pure. An allowlist, as `PUBLIC_DECK_SELECT` is: each field is copied by name, so a
 * column added to a build or to a card later reaches nobody. A change that waits for its owner is
 * private: its line reads as the main build's, as the owner's own resolved list has it, and nothing
 * here says that the change exists. Nor is a change told that the main build has made too.
 * Not responsible for who may read the build: `prisma-shown-builds.ts` asks for it.
 *
 * @module deck/builds/shown-build
 */
import type { PublicCard } from "@/lib/deck/public-deck";
import type { ApiCard } from "@/lib/deck/share-types";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import type { BuildCard } from "./build-rows";
import {
  buildView,
  cardsOfView,
  type BuildCards,
  type BuildViewLine,
} from "./build-view";
import type {
  ShownBuildChange,
  ShownBuildChoice,
  ShownBuildHead,
} from "./shown-build-head";

/** A shown build as stored, with the main build it differs from. */
export interface StoredShownBuild extends ShownBuildChoice, BuildCards {
  readonly id: string;
  readonly description: string | null;
  readonly targetBracket: number | null;
}

/** A shown build, resolved. Its cards still have to be narrowed to the page that shows them. */
export interface ResolvedShownBuild {
  /** For the server alone: a fork keeps it (9.5). */
  readonly id: string;
  readonly head: ShownBuildHead;
  /** Null when the build has none of its own. */
  readonly targetBracket: number | null;
  /** The command zone, then the lines. */
  readonly cards: readonly BuildCard[];
}

/** The order the changes are read in: the command zone first, the cards left out last. */
const KIND_ORDER = ["slot", "add", "quantity", "printing", "out"] as const;

/** @returns the build as others read it */
export function shownBuildOf({
  id,
  slug,
  name,
  description,
  targetBracket,
  main,
  changes: stored,
}: StoredShownBuild): ResolvedShownBuild {
  const view = buildView({ main, changes: stored });
  const slots = view.slots.flatMap((slot): readonly ShownBuildChange[] =>
    slot.isChanged
      ? [
          {
            kind: "slot",
            slot: slot.slot,
            name: slot.name,
            mainName: slot.mainName,
          },
        ]
      : []
  );
  const out = view.out.map(({ card }): ShownBuildChange => ({
    kind: "out",
    name: card.name,
    zone: card.zone,
    quantity: card.quantity,
  }));
  const changes = [...slots, ...view.lines.flatMap(changeOfLine), ...out];
  return {
    id,
    head: {
      slug,
      name,
      description,
      changes: changes.toSorted(
        (left, right) =>
          KIND_ORDER.indexOf(left.kind) - KIND_ORDER.indexOf(right.kind)
      ),
    },
    targetBracket,
    cards: cardsOfView(view),
  };
}

function changeOfLine({
  card: { name, zone, quantity },
  marker,
}: BuildViewLine): readonly ShownBuildChange[] {
  switch (marker?.kind) {
    case "add":
      return [{ kind: "add", name, zone, quantity }];
    case "quantity": {
      const { mainQuantity } = marker;
      return [{ kind: "quantity", name, zone, quantity, mainQuantity }];
    }
    case "printing":
      return [{ kind: "printing", name, zone }];
    // It waits for the owner, who alone may know.
    case "held":
    case undefined:
      return [];
    default: {
      const unknown: never = marker;
      return unknown;
    }
  }
}

/**
 * The deck as its page shows it on one of its builds: the build's cards, under today's rules, and
 * its bracket when it has one.
 *
 * @param cardsOf - narrows the cards to the columns of that page
 */
export function onShownBuild<
  Card,
  Deck extends {
    readonly format: string;
    readonly targetBracket: number;
    readonly cards: readonly unknown[];
  },
>(
  deck: Deck,
  { head, targetBracket, cards }: ResolvedShownBuild,
  cardsOf: (cards: readonly BuildCard[]) => readonly Card[]
): Omit<Deck, "cards" | "targetBracket"> & {
  readonly targetBracket: number;
  readonly cards: readonly Card[];
  readonly shownBuild: ShownBuildHead;
} {
  const current = withCurrentCommanderStatus({ format: deck.format, cards });
  return {
    ...deck,
    targetBracket: targetBracket ?? deck.targetBracket,
    cards: cardsOf(current.cards),
    shownBuild: head,
  };
}

/** The build's rows have no id of their own: their place makes one, whose order as text is theirs. */
const rowId = (index: number): string =>
  `build-${String(index).padStart(4, "0")}`;

/** The cards as the public page and its API send them (`PUBLIC_DECK_CARD_SELECT`). */
export const publicCardsOf = (
  cards: readonly BuildCard[]
): readonly PublicCard[] =>
  cards.map((card, index) => ({
    ...shownColumns(card, index),
    scryfallId: card.scryfallId,
    price: card.price,
  }));

/** The cards as the share link sends them (`SHARED_DECK_SELECT`): neither the printing nor its price. */
export const sharedCardsOf = (
  cards: readonly BuildCard[]
): readonly ApiCard[] =>
  cards.map((card, index) => ({
    ...shownColumns(card, index),
    typeLine: card.typeLine,
  }));

/** The columns both pages show. */
const shownColumns = (card: BuildCard, index: number) => ({
  id: rowId(index),
  name: card.name,
  manaCost: card.manaCost,
  cmc: card.cmc,
  colorIdentity: card.colorIdentity,
  imageUri: card.imageUri,
  artCropUri: card.artCropUri,
  category: card.category,
  quantity: card.quantity,
  isCommander: card.isCommander,
  isPartner: card.isPartner,
  isGameChanger: card.isGameChanger,
  zone: card.zone,
});
