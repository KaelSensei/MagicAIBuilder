/**
 * Editing the cards of a build (I-55 3.3, 3.4).
 *
 * Deck building, pure. The page applies an edit at once with the same function the server stores it
 * with. An edit names the state a line should have, never a step from the last one, so the same
 * edit sent twice changes nothing more. It touches its own line only: the other changes, and those
 * the main build overtook, stay as they are.
 *
 * @module deck/builds/build-edits
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { storedCopyLimitDeck } from "@/lib/deck/copy-limit-write";
import { copiesCountedFor } from "@/lib/deck/counted-copies";
import {
  sameLineState,
  type BuildChange,
  type LineState,
} from "@/lib/deck/deck-build";
import { deckCopyLimit } from "@/lib/deck/multiples";
import type { DeckZone } from "@/lib/deck/types";
import { MAX_CHANGES_PER_BUILD } from "./build-limits";
import type { BuildCard, BuildChangeWithCard } from "./build-rows";
import {
  buildView,
  changesThatStand,
  mainLines,
  type BuildCards,
  type BuildView,
} from "./build-view";

/** One thing the player does to a build's cards. */
export type BuildEdit =
  | {
      readonly kind: "setLine";
      readonly name: string;
      readonly zone: DeckZone;
      /** Copies the build should hold; 0 leaves the card out. */
      readonly quantity: number;
      /** The card, in the printing to hold; null keeps the line's own, or the main build's. */
      readonly card: BuildCard | null;
    }
  /** Drops the change of a line: it follows the main build again. */
  | {
      readonly kind: "followMainLine";
      readonly name: string;
      readonly zone: DeckZone;
    }
  /** The same for a command-zone slot. */
  | { readonly kind: "followMainSlot"; readonly slot: CommandSlot };

/** A build's cards, with the format its copy limit follows. */
export interface EditableBuild extends BuildCards {
  readonly format: string;
}

/**
 * Why an edit changed nothing: the deck may not hold more copies, neither build has the card, the
 * main build changed that line since the build did, or the build has as many changes as it may.
 */
export type BuildEditRefusal =
  "copy-limit" | "no-such-card" | "held" | "too-many-changes";

/** The build's changes after its edits, or the first edit refused. */
export type BuildEditResult =
  | {
      readonly kind: "edited";
      readonly changes: readonly BuildChangeWithCard[];
    }
  | {
      readonly kind: "refused";
      readonly reason: BuildEditRefusal;
      /** The card, or the slot, of the edit refused. */
      readonly subject: string;
    };

type SetLine = Extract<BuildEdit, { kind: "setLine" }>;
type Changes = readonly BuildChangeWithCard[];

/** What an edit is about, for a message: the card's name, or the slot. */
export const subjectOf = (edit: BuildEdit): string =>
  edit.kind === "followMainSlot" ? edit.slot : edit.name;

/**
 * Applies edits one after the other, all of them or none.
 *
 * @param build - the main build now, and the build's changes
 * @param edits - what the player did, oldest first
 */
export function editBuild(
  build: EditableBuild,
  edits: readonly BuildEdit[]
): BuildEditResult {
  let changes = changesThatStand(build);
  for (const edit of edits) {
    const next = changesAfter({ ...build, changes }, edit);
    if (typeof next === "string") {
      return { kind: "refused", reason: next, subject: subjectOf(edit) };
    }
    changes = next;
  }
  return { kind: "edited", changes: changes.map(atItsPlace) };
}

/** Numbers a line's change as the store does, by its place among the changes. */
const atItsPlace = (
  { change, card }: BuildChangeWithCard,
  position: number
): BuildChangeWithCard => ({
  change: change.target === "line" ? { ...change, position } : change,
  card,
});

function changesAfter(
  build: EditableBuild,
  edit: BuildEdit
): Changes | BuildEditRefusal {
  const next =
    edit.kind === "setLine"
      ? changesWithLine(build, edit)
      : build.changes.filter(({ change }) => !isAbout(change, edit));
  if (typeof next === "string") return next;
  if (next.length > MAX_CHANGES_PER_BUILD) return "too-many-changes";
  return passesCopyLimit(build, next, edit) ? "copy-limit" : next;
}

/** Whether a change is on the line, or in the slot, an edit names. */
function isAbout(change: BuildChange, edit: BuildEdit): boolean {
  if (edit.kind === "followMainSlot") {
    return change.target === "commandSlot" && change.slot === edit.slot;
  }
  return (
    change.target === "line" &&
    lineKey(change.name, change.zone) === lineKey(edit.name, edit.zone)
  );
}

function changesWithLine(
  build: EditableBuild,
  edit: SetLine
): Changes | BuildEditRefusal {
  const { name, zone, quantity } = edit;
  const key = lineKey(name, zone);
  const view = buildView(build);
  const isHeld = view.held.some(
    (held) => held.target === "line" && lineKey(held.name, held.zone) === key
  );
  // Written over, the change the player made before would be lost without a word (I-55 4.4).
  if (isHeld) return "held";

  const inMain = mainLines(build.main).get(key);
  const shown = view.lines.find((line) => line.key === key)?.card;
  const card = edit.card ?? shown ?? inMain;
  if (!card) return "no-such-card";

  const place = build.changes.findIndex(({ change }) => isAbout(change, edit));
  const change = changeToLine(inMain ?? null, { ...card, zone, quantity });
  if (change === null) return build.changes.filter((_, at) => at !== place);
  return place < 0
    ? [...build.changes, change]
    : build.changes.with(place, change);
}

/** What the line holds; no copies are no line. */
const stateOf = (card: BuildCard | null): LineState | null =>
  card && card.quantity > 0
    ? { quantity: card.quantity, printing: card.scryfallId }
    : null;

/** The change that gives a line the wanted card; null when the main build has it so already. */
function changeToLine(
  inMain: BuildCard | null,
  wanted: BuildCard
): BuildChangeWithCard | null {
  const expected = stateOf(inMain);
  const value = stateOf(wanted);
  if (sameLineState(expected, value)) return null;
  const { name, zone } = inMain ?? wanted;
  return {
    change: { target: "line", zone, name, position: 0, expected, value },
    card: value && value.printing !== expected?.printing ? wanted : null,
  };
}

/** Copies of a card the limit counts, in a build. */
function copiesIn(view: BuildView, name: string, zone: DeckZone): number {
  const inSlot = (wanted: CommandSlot) => {
    const held = view.slots.find(({ slot }) => slot === wanted)?.name ?? null;
    return held === null ? null : { name: held };
  };
  return copiesCountedFor(
    {
      commander: inSlot("commander"),
      partner: inSlot("partner"),
      cards: view.lines.map(({ card }) => card),
    },
    name,
    zone
  );
}

/**
 * Whether an edit takes a card past the copies the deck may hold (CR 100.2a, CR 903.5b), counted as
 * the main build's editor counts them. A list already past it, in the main build or in the build
 * itself, may stay as it is or lose copies.
 */
function passesCopyLimit(
  build: EditableBuild,
  next: Changes,
  edit: BuildEdit
): boolean {
  const { main, format } = build;
  const after = buildView({ main, changes: next });
  const zone = edit.kind === "followMainSlot" ? "main" : edit.zone;
  const key = edit.kind === "followMainSlot" ? null : lineKey(edit.name, zone);
  const name =
    edit.kind === "followMainSlot"
      ? after.slots.find(({ slot }) => slot === edit.slot)?.name
      : after.lines.find((line) => line.key === key)?.card.name;
  const card = after.lines.find((line) => line.card.name === name)?.card;
  if (!name || !card) return false;
  const copies = copiesIn(after, name, zone);
  const limit = deckCopyLimit(
    card,
    storedCopyLimitDeck({
      format,
      commandZoneNames: after.slots.flatMap(({ slot, name: held }) =>
        slot !== "companion" && held !== null ? [held] : []
      ),
    })
  );
  return (
    copies > limit &&
    copies > copiesIn(buildView(build), name, zone) &&
    copies > copiesIn(buildView({ main, changes: [] }), name, zone)
  );
}

/**
 * The edit that takes another one back.
 *
 * @param before - the build before it
 * @returns null when no edit can: the change dropped was a slot's, or one the main build overtook
 */
export function editTakingBack(
  before: BuildCards,
  edit: BuildEdit
): BuildEdit | null {
  if (edit.kind === "followMainSlot") return null;
  const { name, zone } = edit;
  const old = before.changes.find(({ change }) => isAbout(change, edit));
  if (!old) return { kind: "followMainLine", name, zone };
  const key = lineKey(name, zone);
  const view = buildView(before);
  const shown = view.lines.find((line) => line.key === key);
  if (shown?.marker?.kind === "held") return null;
  if (shown) {
    const { card } = shown;
    const { quantity } = card;
    // The whole card is sent only when the edit may take its printing away.
    const inMain = mainLines(before.main).get(key);
    const isPrintingKept =
      card.scryfallId === inMain?.scryfallId &&
      (edit.kind === "followMainLine" || edit.card === null);
    return {
      kind: "setLine",
      name,
      zone,
      quantity,
      card: isPrintingKept ? null : card,
    };
  }
  return view.out.some((line) => line.key === key)
    ? { kind: "setLine", name, zone, quantity: 0, card: null }
    : null;
}
