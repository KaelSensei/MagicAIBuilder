/**
 * The review of a build whose main build moved: what each choice does to a change set aside
 * (I-55 4.4).
 *
 * Deck building, pure. The page checks a choice with the same function the server stores it with.
 * A decision names a line or a slot, so the same review sent twice changes nothing more; one about
 * a place with nothing set aside is passed over, so a review is no way round the refusal of edits.
 *
 * Not responsible for: which change is set aside (`resolveBuild`), or the main build the player
 * reviewed (`DeckBuildStore.markReviewed`).
 *
 * @module deck/builds/build-review
 */
import {
  resolveBuild,
  sameCard,
  sameLineState,
  type BuildChange,
  type LineState,
} from "@/lib/deck/deck-build";
import {
  placeOf,
  type BuildEditResult,
  type BuildPlace,
  type EditableBuild,
  type RefusedEdit,
  type SingleBuildEdit,
} from "./build-edit";
import { editBuild } from "./build-edits";
import {
  buildListOf,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";
import { changesThatStand, mainLines, type BuildCards } from "./build-view";

/** What the player chooses for one change the main build overtook. */
export type ReviewDecision =
  /** The change stays, recorded again against the main build of now. */
  | { readonly kind: "keepMine"; readonly place: BuildPlace }
  /** The change goes: the line or the slot follows the main build. */
  | { readonly kind: "takeMain"; readonly place: BuildPlace }
  /** Something else in its place, held to the deck's rules as any edit is. */
  | {
      readonly kind: "edit";
      readonly edit: Extract<SingleBuildEdit, { kind: "setLine" | "setSlot" }>;
    };

const heldChanges = ({ main, changes }: BuildCards): readonly BuildChange[] =>
  resolveBuild(
    buildListOf(main),
    changes.map(({ change }) => change)
  ).statuses.flatMap(({ change, status }) =>
    status === "held" ? [change] : []
  );

const subjectOfChange = (change: BuildChange): string =>
  change.target === "line" ? change.name : change.slot;

/**
 * Why a build takes no edit yet, null when it does: a save would otherwise pass over a change set
 * aside without a word (I-55 4.4).
 */
export function reviewFirst(build: BuildCards): RefusedEdit | null {
  const [first] = heldChanges(build);
  return first ? { reason: "held", subject: subjectOfChange(first) } : null;
}

/**
 * Settles changes set aside, all the decisions or none.
 *
 * Keeping one's own and taking the main build's are never refused by the deck's rules: no edit is
 * taken until every change is settled, so a refusal could leave the player without a way out. The
 * build's legality says what is wrong with it.
 *
 * @returns every change of the build afterwards; refused with `no-such-card` when neither build
 *   has the card of a change to keep, which the caller may then send as an edit with its card
 */
export function reviewBuild(
  build: EditableBuild,
  decisions: readonly ReviewDecision[]
): BuildEditResult {
  let changes = changesThatStand(build);
  for (const decision of decisions) {
    const result = settle({ ...build, changes }, decision);
    if (result.kind === "refused") return result;
    ({ changes } = result);
  }
  // Numbers the changes by their place, as any edit does.
  return editBuild({ ...build, changes }, []);
}

function settle(
  build: EditableBuild,
  decision: ReviewDecision
): BuildEditResult {
  const { changes } = build;
  const place = placeOf(
    decision.kind === "edit" ? decision.edit : decision.place
  );
  const isHeld = heldChanges(build).some((change) => placeOf(change) === place);
  const made = changes.find(({ change }) => placeOf(change) === place);
  if (!isHeld || !made) return { kind: "edited", changes };

  const others = changes.filter((other) => other !== made);
  switch (decision.kind) {
    case "takeMain":
      return { kind: "edited", changes: others };
    case "keepMine": {
      const kept = keptAgainst(build.main, made);
      if (kept === "no-such-card") {
        const subject = subjectOfChange(made.change);
        return { kind: "refused", reason: kept, subject };
      }
      return {
        kind: "edited",
        changes: changes.flatMap((other) =>
          other === made ? (kept ?? []) : other
        ),
      };
    }
    case "edit": {
      const { edit } = decision;
      const card = edit.card ?? (edit.kind === "setLine" ? made.card : null);
      return editBuild({ ...build, changes: others }, [{ ...edit, card }]);
    }
    default: {
      const unknown: never = decision;
      return unknown;
    }
  }
}

/** The change recorded against the main build of now; null when that makes the two the same. */
function keptAgainst(
  main: readonly BuildCard[],
  { change, card }: BuildChangeWithCard
): BuildChangeWithCard | null | "no-such-card" {
  if (change.target === "commandSlot") {
    const expected = buildListOf(main).commandZone[change.slot];
    return sameCard(expected, change.value)
      ? null
      : { change: { ...change, expected }, card };
  }
  const inMain = mainLines(main).get(placeOf(change));
  const expected: LineState | null = inMain
    ? { quantity: inMain.quantity, printing: inMain.scryfallId }
    : null;
  const value = valueToKeep(change, expected);
  if (sameLineState(expected, value)) return null;
  if (value === null || value.printing === expected?.printing) {
    return { change: { ...change, expected, value }, card: null };
  }
  return card
    ? { change: { ...change, expected, value }, card }
    : "no-such-card";
}

/**
 * What the player's change sets. One that only changed the copies had the main build's printing
 * because the main build had it: it follows to the new one.
 */
function valueToKeep(
  { expected, value }: Extract<BuildChange, { target: "line" }>,
  main: LineState | null
): LineState | null {
  const followsPrinting =
    value !== null && expected !== null && value.printing === expected.printing;
  return followsPrinting && main
    ? { ...value, printing: main.printing }
    : value;
}
