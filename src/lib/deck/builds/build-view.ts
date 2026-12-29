/**
 * A build as its editor shows it (I-55 3.2): each line with its card and a marker for what sets it
 * apart from the main build, the lines left out, and the changes the main build overtook.
 *
 * Deck building, pure and safe in the browser: the server and the page read a build with it.
 *
 * @module deck/builds/build-view
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  COMMAND_SLOTS,
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import {
  resolveBuild,
  type BuildChange,
  type LineChange,
  type LineState,
} from "@/lib/deck/deck-build";
import type { DeckZone } from "@/lib/deck/types";
import {
  buildListOf,
  orderedCards,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";

/** A build's cards: the main build's, and the build's changes to them. */
export interface BuildCards {
  readonly main: readonly BuildCard[];
  readonly changes: readonly BuildChangeWithCard[];
}

/** What sets a line apart from the main build, null when nothing does. */
export type LineMarker =
  | { readonly kind: "add" }
  | {
      readonly kind: "quantity";
      readonly mainQuantity: number;
      /** Whether the printing differs too. */
      readonly isOtherPrinting: boolean;
    }
  | { readonly kind: "printing" }
  /** The main build moved since: the line shows the main build's copies. */
  | { readonly kind: "held" };

/** One line of a build. */
export interface BuildViewLine {
  readonly key: string;
  /** `quantity` is the build's. */
  readonly card: BuildCard;
  readonly marker: LineMarker | null;
}

/** One command-zone slot of a build; a slot empty in both builds is left out. */
export interface BuildViewSlot {
  readonly slot: CommandSlot;
  /** Null when the build leaves the slot empty. */
  readonly name: string | null;
  /** Its card, for its colours. */
  readonly card: BuildCard | null;
  readonly isChanged: boolean;
  readonly mainName: string | null;
}

/** A change the build does not apply, because the main build holds a third value (I-55 4.2). */
export type HeldChange =
  | {
      readonly target: "line";
      readonly name: string;
      readonly zone: DeckZone;
      /** Copies the main build has now; 0 for none. */
      readonly mainQuantity: number;
      /** Copies the build asked for; 0 to leave the card out. */
      readonly wantedQuantity: number;
      /** Whether the build asked for another printing than the one the main build has now. */
      readonly isOtherPrinting: boolean;
      /** The printing the build asked for, when neither build has the card any more. */
      readonly lostPrinting: string | null;
    }
  | {
      readonly target: "commandSlot";
      readonly slot: CommandSlot;
      readonly mainName: string | null;
      readonly wantedName: string | null;
    };

/** A change the main build has made too, so that it says nothing any more (I-55 4.2). */
export type AbsorbedChange =
  | {
      readonly target: "line";
      readonly name: string;
      readonly zone: DeckZone;
      /** Copies both have; 0 for a card both leave out. */
      readonly quantity: number;
    }
  | {
      readonly target: "commandSlot";
      readonly slot: CommandSlot;
      /** The card both have there; null for none. */
      readonly name: string | null;
    };

/** A build resolved against the main build. */
export interface BuildView {
  readonly slots: readonly BuildViewSlot[];
  readonly lines: readonly BuildViewLine[];
  /** The main build's lines this build leaves out, with the main build's copies. */
  readonly out: readonly BuildViewLine[];
  readonly held: readonly HeldChange[];
  /** Dropped by the next edit of the build. */
  readonly absorbed: readonly AbsorbedChange[];
  /** How many of its changes apply. */
  readonly differences: number;
}

interface StandingLine {
  readonly change: LineChange;
  readonly isHeld: boolean;
  readonly card: BuildCard | null;
}

/** The main build's card of each line: its first printing, with every copy of the line. */
export function mainLines(
  main: readonly BuildCard[]
): ReadonlyMap<string, BuildCard> {
  const first = new Map<string, BuildCard>();
  for (const row of orderedCards(main)) {
    if (commandSlotOf(row) !== null) continue;
    const key = lineKey(row.name, row.zone);
    const held = first.get(key);
    first.set(
      key,
      held ? { ...held, quantity: held.quantity + row.quantity } : row
    );
  }
  return first;
}

/** The changes that still say something: one the main build has caught up with is gone (4.2). */
export function changesThatStand({
  main,
  changes,
}: BuildCards): readonly BuildChangeWithCard[] {
  const absorbed = new Set<BuildChange>(
    resolveBuild(
      buildListOf(main),
      changes.map(({ change }) => change)
    ).statuses.flatMap(({ change, status }) =>
      status === "absorbed" ? [change] : []
    )
  );
  return changes.filter(({ change }) => !absorbed.has(change));
}

/** @returns the build as its editor shows it, lines in the order `resolveBuild` gives them */
export function buildView(build: BuildCards): BuildView {
  const { main, changes } = build;
  const mainList = buildListOf(main);
  const cardOf = new Map(changes.map(({ change, card }) => [change, card]));
  const { list, statuses } = resolveBuild(
    mainList,
    changes.map(({ change }) => change)
  );
  const standing = new Map<string, StandingLine>();
  const changedSlots = new Map<CommandSlot, BuildCard | null>();
  const heldSlots: HeldChange[] = [];
  const absorbed: AbsorbedChange[] = [];
  for (const { change, status } of statuses) {
    if (status === "absorbed") absorbed.push(absorbedChange(change));
    else if (change.target === "line") {
      standing.set(lineKey(change.name, change.zone), {
        change,
        isHeld: status === "held",
        card: cardOf.get(change) ?? null,
      });
    } else if (status === "applied") {
      changedSlots.set(change.slot, cardOf.get(change) ?? null);
    } else {
      const { target, slot, value } = change;
      const mainName = mainList.commandZone[slot];
      heldSlots.push({ target, slot, mainName, wantedName: value });
    }
  }
  const cards = mainLines(main);
  const lines = list.lines.flatMap(({ name, zone, quantity }) => {
    const key = lineKey(name, zone);
    const line = standing.get(key);
    const card = (line?.isHeld ? null : line?.card) ?? cards.get(key);
    return card
      ? [{ key, card: { ...card, quantity }, marker: markerOf(line) }]
      : [];
  });
  const held = [...standing].flatMap(([key, line]) =>
    line.isHeld ? [heldLine(line, cards.get(key))] : []
  );
  const out = [...standing].flatMap(([key, { change, isHeld }]) => {
    const card = cards.get(key);
    return card && !isHeld && change.value === null
      ? [{ key, card, marker: null }]
      : [];
  });
  return {
    slots: COMMAND_SLOTS.map((slot) => ({
      slot,
      name: list.commandZone[slot],
      card:
        changedSlots.get(slot) ??
        main.find(
          (row) =>
            commandSlotOf(row) === slot && row.name === list.commandZone[slot]
        ) ??
        null,
      isChanged: changedSlots.has(slot),
      mainName: mainList.commandZone[slot],
    })).filter(({ name, mainName }) => name !== null || mainName !== null),
    lines,
    out,
    held: [...heldSlots, ...held],
    absorbed,
    differences: changedSlots.size + standing.size - held.length,
  };
}

/** Every card the build holds, as rows of a deck, to compare it with another list. */
export const cardsOfView = ({
  slots,
  lines,
}: BuildView): readonly BuildCard[] => [
  ...slots.flatMap(({ name, card }) => (name !== null && card ? [card] : [])),
  ...lines.map(({ card }) => card),
];

function absorbedChange(change: BuildChange): AbsorbedChange {
  if (change.target === "commandSlot") {
    const { target, slot, value } = change;
    return { target, slot, name: value };
  }
  const { target, name, zone, value } = change;
  return { target, name, zone, quantity: value?.quantity ?? 0 };
}

function heldLine(
  { change: { name, zone, expected, value }, card }: StandingLine,
  main: BuildCard | undefined
): HeldChange {
  // A change of the copies alone has the main build's printing, whichever that is now.
  const choosesPrinting = value?.printing !== expected?.printing;
  return {
    target: "line",
    name,
    zone,
    mainQuantity: main?.quantity ?? 0,
    wantedQuantity: value?.quantity ?? 0,
    isOtherPrinting:
      value !== null &&
      main !== undefined &&
      choosesPrinting &&
      value.printing !== main.scryfallId,
    lostPrinting: value && !card && !main ? value.printing : null,
  };
}

function markerOf(line: StandingLine | undefined): LineMarker | null {
  if (!line) return null;
  if (line.isHeld) return { kind: "held" };
  const { expected, value } = line.change;
  if (expected === null) return { kind: "add" };
  return hasOtherCopies(expected, value)
    ? {
        kind: "quantity",
        mainQuantity: expected.quantity,
        isOtherPrinting: value !== null && expected.printing !== value.printing,
      }
    : { kind: "printing" };
}

const hasOtherCopies = (main: LineState, build: LineState | null): boolean =>
  main.quantity !== build?.quantity;
