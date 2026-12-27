"use client";
/**
 * What the player does to a build's cards, sent to that build's address; a refusal is told in a
 * toast, which shows over the quick-add palette too.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/use-build-edits
 */
import { useMemo } from "react";
import { useToastStore } from "@/hooks/useToast";
import { addToBuild } from "@/lib/deck/builds/add-to-build";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import type { BuildEdit, RefusedEdit } from "@/lib/deck/builds/build-edit";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { printingByRule } from "@/lib/printing/ask-printing-rule";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { pageBuilds } from "./builds-on-page";
import { ownedPrinting } from "./card-printings";
import { useRefusalText } from "./use-refusal-text";

/** A line of the build. */
type Line = Pick<DeckCard, "name" | "zone">;

/** The edits of one build. */
export interface BuildEdits {
  /** Makes an edit, one step of the undo. */
  readonly make: (edit: BuildEdit) => void;
  /** Gives a line that many copies; 0 leaves the card out. */
  readonly setQuantity: (line: Line, quantity: number) => void;
  /** Lets a line follow the main build again. */
  readonly follow: (line: Line) => void;
  /** Drops a change the main build overtook. */
  readonly dropHeld: (held: HeldChange) => void;
  /** @returns whether the card was added */
  readonly add: (card: ScryfallCard, zone: DeckZone) => Promise<boolean>;
  readonly undo: () => void;
}

/** @param address - the build the edits go to, whatever the page shows once they are sent */
export function useBuildEdits(address: BuildAddress): BuildEdits {
  const textOf = useRefusalText();
  return useMemo(() => {
    const tell = (refused: RefusedEdit | null): boolean => {
      if (refused === null) return true;
      useToastStore.getState().add("warning", textOf(refused));
      return false;
    };
    const make = (edit: BuildEdit) => {
      tell(pageBuilds.edit(address, edit));
    };
    const follow = ({ name, zone }: Line) =>
      make({ kind: "followMainLine", name, zone });
    return {
      make,
      follow,
      setQuantity: ({ name, zone }, quantity) =>
        make({ kind: "setLine", name, zone, quantity, card: null }),
      dropHeld: (held) =>
        held.target === "line"
          ? follow(held)
          : make({ kind: "followMainSlot", slot: held.slot }),
      add: async (card, zone) =>
        tell(
          await addToBuild(
            { address, card, zone },
            { editor: pageBuilds, ownedPrinting, printingByRule }
          )
        ),
      undo: () => {
        pageBuilds.undo(address);
      },
    };
  }, [address, textOf]);
}
