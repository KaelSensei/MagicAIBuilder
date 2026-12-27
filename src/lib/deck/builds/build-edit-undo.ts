/**
 * Taking an edit of a build back.
 *
 * Deck building, pure. Undo is an edit like another: it goes through the same rules and the same
 * request.
 *
 * @module deck/builds/build-edit-undo
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import { placeOf, type BuildEdit, type SingleBuildEdit } from "./build-edit";
import { buildView, mainLines, type BuildCards } from "./build-view";

/**
 * The edit that takes another one back.
 *
 * @param before - the build before it
 * @returns null when no edit can: it drops a change the main build overtook
 */
export function editTakingBack(
  before: BuildCards,
  edit: BuildEdit
): BuildEdit | null {
  const takeBack = takingBackFrom(before);
  if (edit.kind !== "together") return takeBack(edit);
  const edits = edit.edits.flatMap((step) => takeBack(step) ?? []);
  return edits.length === edit.edits.length
    ? { kind: "together", edits }
    : null;
}

/** Finds the edit that gives a line or a slot back what `before` had there. */
function takingBackFrom(
  before: BuildCards
): (edit: SingleBuildEdit) => SingleBuildEdit | null {
  const changes = new Map(
    before.changes.map((made) => [placeOf(made.change), made])
  );
  const view = buildView(before);
  const main = mainLines(before.main);
  const held = new Set(
    view.held.map((change) =>
      change.target === "line" ? lineKey(change.name, change.zone) : change.slot
    )
  );
  const lines = new Map(view.lines.map(({ key, card }) => [key, card]));

  return (edit) => {
    const place = placeOf(edit);
    const old = changes.get(place);
    if (old && held.has(place)) return null;
    if ("slot" in edit) {
      const { slot } = edit;
      if (!old) return { kind: "followMainSlot", slot };
      const { card } = old;
      return card || old.change.value === null
        ? { kind: "setSlot", slot, card }
        : null;
    }
    const { name, zone } = edit;
    if (!old) return { kind: "followMainLine", name, zone };
    const card = lines.get(place);
    if (!card) return { kind: "setLine", name, zone, quantity: 0, card: null };
    // The whole card is sent only when the edit may take its printing away.
    const isPrintingKept =
      card.scryfallId === main.get(place)?.scryfallId &&
      (edit.kind === "followMainLine" || edit.card === null);
    const { quantity } = card;
    return {
      kind: "setLine",
      name,
      zone,
      quantity,
      card: isPrintingKept ? null : card,
    };
  };
}
