/**
 * Editing the cards of a build (I-55 3.3, 3.4, 3.5).
 *
 * Deck building, pure. The page applies an edit at once with the same function the server stores it
 * with. An edit names the state a line or a slot should have, never a step from the last one, so the
 * same edit sent twice changes nothing more. It touches what it names only: the other changes, and
 * those the main build overtook, stay as they are.
 *
 * What the player does in one go, such as saving a whole list, is one edit too (`together`): it is
 * made whole or not at all, judged by the build it leaves, and taken back whole.
 *
 * @module deck/builds/build-edits
 */
import {
  sameCard,
  sameLineState,
  type BuildChange,
  type CommandZone,
  type LineState,
} from "@/lib/deck/deck-build";
import {
  placeOf,
  subjectOf,
  type BuildEdit,
  type BuildEditRefusal,
  type BuildEditResult,
  type EditableBuild,
  type RefusedEdit,
  type SingleBuildEdit,
} from "./build-edit";
import { commandZoneRefusal, copyLimitRefusal } from "./build-edit-rules";
import { MAX_CHANGES_PER_BUILD } from "./build-limits";
import {
  buildListOf,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";
import { buildView, changesThatStand, mainLines } from "./build-view";

type SetLine = Extract<SingleBuildEdit, { kind: "setLine" }>;
type SetSlot = Extract<SingleBuildEdit, { kind: "setSlot" }>;

/** The main build, as an edit is compared with it. */
interface MainState {
  readonly lines: ReadonlyMap<string, BuildCard>;
  readonly slots: CommandZone;
}

const stepsOf = (edit: BuildEdit): readonly SingleBuildEdit[] =>
  edit.kind === "together" ? edit.edits : [edit];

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
  const main: MainState = {
    lines: mainLines(build.main),
    slots: buildListOf(build.main).commandZone,
  };
  let changes = changesThatStand(build);
  for (const edit of edits) {
    const next = changesAfter({ ...build, changes }, main, stepsOf(edit));
    if ("reason" in next) return { kind: "refused", ...next };
    ({ changes } = next);
  }
  return {
    kind: "edited",
    changes: changes.map((made, position) => atItsPlace(made, position)),
  };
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
  main: MainState,
  steps: readonly SingleBuildEdit[]
): { readonly changes: readonly BuildChangeWithCard[] } | RefusedEdit {
  const next = new Map(
    build.changes.map((made) => [placeOf(made.change), made])
  );
  let subject = "";
  for (const step of steps) {
    subject = subjectOf(step);
    const place = placeOf(step);
    const made = changeMadeBy(step, next.get(place), main);
    if (typeof made === "string") {
      const isHeldSlot = made === "held" && step.kind === "setSlot";
      return { reason: made, subject: isHeldSlot ? step.slot : subject };
    }
    if (made === null) next.delete(place);
    else next.set(place, made);
  }
  if (next.size > MAX_CHANGES_PER_BUILD) {
    return { reason: "too-many-changes", subject };
  }
  const changes = [...next.values()];
  const edited = {
    build,
    before: buildView(build),
    after: buildView({ main: build.main, changes }),
  };
  return (
    commandZoneRefusal(edited, steps) ??
    copyLimitRefusal(edited, steps) ?? { changes }
  );
}

/**
 * The change an edit leaves at its place, null for none.
 *
 * @param held - the change there now
 */
function changeMadeBy(
  edit: SingleBuildEdit,
  held: BuildChangeWithCard | undefined,
  main: MainState
): BuildChangeWithCard | null | BuildEditRefusal {
  switch (edit.kind) {
    case "followMainLine":
    case "followMainSlot":
      return null;
    // Written over, a change the player made before the main build moved would be lost without a
    // word (I-55 4.4).
    case "setLine":
      return held && isOvertaken(held.change, main)
        ? "held"
        : lineChangeTo(edit, held, main);
    case "setSlot":
      return held && isOvertaken(held.change, main)
        ? "held"
        : slotChangeTo(edit, main);
    default: {
      const unknown: never = edit;
      return unknown;
    }
  }
}

const isOvertaken = (change: BuildChange, main: MainState): boolean =>
  change.target === "line"
    ? !sameLineState(
        stateOf(main.lines.get(placeOf(change)) ?? null),
        change.expected
      )
    : !sameCard(main.slots[change.slot], change.expected);

/** What the line holds; no copies are no line. */
const stateOf = (card: BuildCard | null): LineState | null =>
  card && card.quantity > 0
    ? { quantity: card.quantity, printing: card.scryfallId }
    : null;

/** The change that gives a line the wanted card; null when the main build has it so already. */
function lineChangeTo(
  edit: SetLine,
  held: BuildChangeWithCard | undefined,
  main: MainState
): BuildChangeWithCard | null | "no-such-card" {
  const { zone, quantity } = edit;
  const inMain = main.lines.get(placeOf(edit)) ?? null;
  const card = edit.card ?? held?.card ?? inMain;
  if (!card) return "no-such-card";
  const wanted = { ...card, zone, quantity };
  const expected = stateOf(inMain);
  const value = stateOf(wanted);
  if (sameLineState(expected, value)) return null;
  const { name } = inMain ?? wanted;
  return {
    change: { target: "line", zone, name, position: 0, expected, value },
    card: value && value.printing !== expected?.printing ? wanted : null,
  };
}

/** The change that gives a slot the wanted card; null when the main build has it there already. */
function slotChangeTo(
  { slot, card }: SetSlot,
  main: MainState
): BuildChangeWithCard | null {
  const expected = main.slots[slot];
  const value = card?.name ?? null;
  return sameCard(expected, value)
    ? null
    : { change: { target: "commandSlot", slot, expected, value }, card };
}
