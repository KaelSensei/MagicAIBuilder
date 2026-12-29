/**
 * The checklist of a project as a CSV, to plan in a spreadsheet: blank, or with what each slot
 * holds (I-113 4.3).
 *
 * Deck interchange, pure. It is in English whatever the page's language, like the site's other CSV
 * files. The names and the notes a player typed are cells that a spreadsheet cannot run (`csvText`).
 *
 * @module deck/projects/project-checklist
 */
import { BYTE_ORDER_MARK, csvText } from "@/lib/csv";
import type { IdentityColor } from "@/lib/deck/player-stats";
import type { Misfit, SlotView } from "./project-view";

/** Blank to fill by hand, or with what the project holds. */
export type ChecklistKind = "blank" | "filled";

const COLOUR_NAMES: Readonly<Record<IdentityColor, string>> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
};

const identityWords = (identity: readonly IdentityColor[]): string =>
  identity.map((color) => COLOUR_NAMES[color]).join(", ") || "Colourless";

const STATE_WORDS: Readonly<Record<SlotView["state"], string>> = {
  built: "Built",
  planned: "Planned",
  empty: "Empty",
  skipped: "Skipped",
};

/** What a slot holds, as a line of a checklist: empty where it holds nothing. */
export interface SlotContent {
  readonly deck: string;
  /** Both partners of a pair (CR 702.124); the commander planned for a slot without a deck. */
  readonly commanders: readonly string[];
  /** The player's words on what they plan. */
  readonly note: string;
  /** Why the deck chosen for the slot no longer fits it, if so. */
  readonly misfit: Misfit | null;
}

const NOTHING: SlotContent = {
  deck: "",
  commanders: [],
  note: "",
  misfit: null,
};

/** @returns the deck of the slot and its commanders, or what is planned there */
export function slotContentOf(slot: SlotView): SlotContent {
  switch (slot.state) {
    case "built":
      return {
        ...NOTHING,
        deck: slot.deck.name,
        commanders: slot.deck.commanders,
        misfit: slot.misfit,
      };
    case "planned": {
      const { commanderName, note = "" } = slot.plan;
      return {
        ...NOTHING,
        commanders: commanderName ? [commanderName] : [],
        note,
      };
    }
    case "empty":
    case "skipped":
      return NOTHING;
    default: {
      const unhandled: never = slot;
      return unhandled;
    }
  }
}

const HEADERS: Readonly<Record<ChecklistKind, string>> = {
  blank: "Colour identity,Letters,Done,Deck,Commander,Note",
  filled: "Colour identity,Letters,State,Deck,Commander,Note,No longer fits",
};

/** Nothing after the identity: a blank list says nothing of the player's decks or decisions. */
const blankCells = (): readonly string[] => ["", "", "", ""];

function misfitWords(misfit: Misfit | null): string {
  if (misfit === null) return "";
  return misfit.kind === "otherIdentity"
    ? `Colour identity: ${identityWords(misfit.identity)}`
    : "Not a Commander deck";
}

function filledCells(slot: SlotView): readonly string[] {
  const { deck, commanders, note, misfit } = slotContentOf(slot);
  return [
    STATE_WORDS[slot.state],
    deck,
    commanders.join("; "),
    note,
    misfitWords(misfit),
  ];
}

/** @returns one row per slot, in the project's order, under a header */
export function projectChecklistCsv(
  slots: readonly SlotView[],
  kind: ChecklistKind
): string {
  const cellsOf = kind === "blank" ? blankCells : filledCells;
  const rows = slots.map((slot) =>
    [identityWords(slot.identity), slot.key, ...cellsOf(slot)]
      .map(csvText)
      .join(",")
  );
  return BYTE_ORDER_MARK + [HEADERS[kind], ...rows].join("\n");
}
