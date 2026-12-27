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
import { useTranslations } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import { addToBuild } from "@/lib/deck/builds/add-to-build";
import type { BuildAddress } from "@/lib/deck/builds/build-editor";
import type { BuildEditRefusal } from "@/lib/deck/builds/build-edits";
import { MAX_CHANGES_PER_BUILD } from "@/lib/deck/builds/build-limits";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import { getOwnedPrinting } from "@/lib/deck/store";
import { printingColumns } from "@/lib/deck/store-card-faces";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import { printingByRule } from "@/lib/printing/ask-printing-rule";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { pageBuilds } from "./builds-on-page";

/** A line of the build. */
type Line = Pick<DeckCard, "name" | "zone">;

/** The edits of one build. */
export interface BuildEdits {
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

const REFUSALS = {
  "copy-limit": "copyLimit",
  "no-such-card": "noSuchCard",
  held: "held",
  "too-many-changes": "tooManyChanges",
} as const satisfies Record<BuildEditRefusal, string>;

const ownedPrinting = async (card: ScryfallCard) => {
  const { other, printingSource } = await getOwnedPrinting(card);
  return printingSource === "owned"
    ? printingColumns(other ?? card, "owned")
    : null;
};

/** @param address - the build the edits go to, whatever the page shows once they are sent */
export function useBuildEdits(address: BuildAddress): BuildEdits {
  const t = useTranslations("builder.builds.refused");
  return useMemo(() => {
    const tell = (refusal: BuildEditRefusal | null, name: string): boolean => {
      if (refusal === null) return true;
      useToastStore
        .getState()
        .add(
          "warning",
          t(REFUSALS[refusal], { name, limit: MAX_CHANGES_PER_BUILD })
        );
      return false;
    };
    const follow = ({ name, zone }: Line) => {
      const edit = { kind: "followMainLine", name, zone } as const;
      tell(pageBuilds.edit(address, edit), name);
    };
    return {
      follow,
      setQuantity: ({ name, zone }, quantity) => {
        const edit = {
          kind: "setLine",
          name,
          zone,
          quantity,
          card: null,
        } as const;
        tell(pageBuilds.edit(address, edit), name);
      },
      dropHeld: (held) => {
        if (held.target === "line") return follow(held);
        const { slot } = held;
        tell(pageBuilds.edit(address, { kind: "followMainSlot", slot }), slot);
      },
      add: async (card, zone) =>
        tell(
          await addToBuild(
            { address, card, zone },
            { editor: pageBuilds, ownedPrinting, printingByRule }
          ),
          card.name
        ),
      undo: () => {
        pageBuilds.undo(address);
      },
    };
  }, [address, t]);
}
