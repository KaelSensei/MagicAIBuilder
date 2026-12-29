/**
 * What a player ticks to give changes of a build to the main build (I-55 5.1).
 *
 * Deck building, pure. Changes about the same card are one choice: a card that moved is one change
 * where it left and one where it went, and a new commander leaves the deck's other cards at the same
 * time. Taken one without the other, the main build would lose the card or hold it twice.
 *
 * Not responsible for: whether the main build can take the choice (`promotion` in `main-move.ts`).
 *
 * @module deck/builds/promotion-choices
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { resolveBuild, type BuildChange } from "@/lib/deck/deck-build";

import type { DeckZone } from "@/lib/deck/types";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { placeOf, type BuildPlace } from "./build-edit";
import { buildListOf } from "./build-rows";
import type { BuildCards } from "./build-view";

/** What each build has at one place. */
export type ChoiceFact =
  | {
      readonly target: "line";
      readonly name: string;
      readonly zone: DeckZone;
      /** Copies in the main build; 0 for none. */
      readonly main: number;
      /** Copies in the build; 0 for none. */
      readonly build: number;
      /** Whether both have the card, in two printings. */
      readonly isOtherPrinting: boolean;
    }
  | {
      readonly target: "commandSlot";
      readonly slot: CommandSlot;
      readonly main: string | null;
      readonly build: string | null;
    };

/** Changes given to the main build together. */
export interface PromotionChoice {
  /** Stays the same while the build has these changes. */
  readonly key: string;
  readonly places: readonly BuildPlace[];
  readonly facts: readonly ChoiceFact[];
}

interface Group {
  readonly names: ReadonlySet<string>;
  readonly changes: readonly BuildChange[];
}

/** @returns a choice for each group of changes that apply, in the order the build has them */
export function promotionChoices({
  main,
  changes,
}: BuildCards): readonly PromotionChoice[] {
  const { statuses } = resolveBuild(
    buildListOf(main),
    changes.map(({ change }) => change)
  );
  let groups: readonly Group[] = [];
  for (const { change, status } of statuses) {
    if (status === "applied") groups = withChange(groups, change);
  }
  return groups.map(({ changes: together }) => ({
    key: together.map(placeOf).join("|"),
    places: together.map((change) =>
      change.target === "commandSlot"
        ? { slot: change.slot }
        : { name: change.name, zone: change.zone }
    ),
    facts: together.map(factOf),
  }));
}

/** Joins every group about a card of the change, at the place of the first one. */
function withChange(
  groups: readonly Group[],
  change: BuildChange
): readonly Group[] {
  const names = namesIn(change);
  const about = groups.filter((group) =>
    names.some((name) => group.names.has(name))
  );
  const joined: Group = {
    names: new Set([...about.flatMap((group) => [...group.names]), ...names]),
    changes: [...about.flatMap((group) => group.changes), change],
  };
  const [first] = about;
  return first
    ? groups.flatMap((group) => {
        if (group === first) return [joined];
        return about.includes(group) ? [] : [group];
      })
    : [...groups, joined];
}

const namesIn = (change: BuildChange): readonly string[] =>
  (change.target === "line"
    ? [change.name]
    : [change.expected, change.value].filter((name) => name !== null)
  ).map(normalizeImportedName);

function factOf(change: BuildChange): ChoiceFact {
  if (change.target === "commandSlot") {
    const { target, slot, expected, value } = change;
    return { target, slot, main: expected, build: value };
  }
  const { target, name, zone, expected, value } = change;
  return {
    target,
    name,
    zone,
    main: expected?.quantity ?? 0,
    build: value?.quantity ?? 0,
    isOtherPrinting:
      expected !== null &&
      value !== null &&
      expected.printing !== value.printing,
  };
}
