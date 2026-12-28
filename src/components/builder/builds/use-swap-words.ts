"use client";
/**
 * The swap kit and the swap sheets in the player's words, the same on screen and on paper
 * (I-55 7.4).
 *
 * Deck building (ui), loaded with `SwapKitDialog`.
 *
 * @module builder/builds/use-swap-words
 */
import { useFormatter, useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import type { ListPlace } from "@/lib/deck/builds/build-difference";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import type { KitCard } from "@/lib/deck/builds/swap-kit";
import type { PaperGroup, PaperLine } from "@/lib/deck/builds/swap-paper";
import type { SheetLine } from "@/lib/deck/builds/swap-sheet";

/** A line of the paper, with its card for the screen. */
export interface SwapWordsLine extends PaperLine {
  readonly key: string;
  readonly card: BuildCard | null;
}

/** Lines under one title. */
export interface SwapWordsGroup extends PaperGroup {
  readonly lines: readonly SwapWordsLine[];
}

/** The two lists a sheet goes between, by name. */
export interface Way {
  readonly from: string;
  readonly to: string;
}

const GROUPS = [
  { verb: "OUT", title: "out" },
  { verb: "MOVE", title: "move" },
  { verb: "IN", title: "in" },
] as const;

/** How many copies the lines are about, together. */
export const copiesIn = (
  lines: readonly { readonly quantity: number }[]
): number => lines.reduce((sum, { quantity }) => sum + quantity, 0);

const joined = (facts: readonly (string | null)[]): string | null =>
  facts.filter((fact) => fact !== null).join(" · ") || null;

/** @returns functions that word a kit, a sheet and a list of builds */
export function useSwapWords() {
  const t = useTranslations("builder.builds");
  const format = useFormatter();
  const lookUp = useLocalizedDeckLookup();
  const cardName = (name: string): string => lookUp(name)?.name ?? name;
  const placeName = (place: ListPlace): string =>
    place === "commander" || place === "partner" || place === "companion"
      ? t(`slots.${place}`)
      : t(`zones.${place}`);
  const placeOf = ({ place, to }: SheetLine): string | null => {
    if (to) {
      return t("compare.moved", { from: placeName(place), to: placeName(to) });
    }
    return place === "main" ? null : placeName(place);
  };
  const printingOf = (line: SheetLine, way: Way): string | null => {
    if (!line.isOtherPrinting || line.verb === "MOVE") return null;
    const name = line.verb === "OUT" ? way.from : way.to;
    return t("swap.printingOf", { name });
  };

  const kitGroup = (kit: readonly KitCard[]): SwapWordsGroup => ({
    title: t("swap.kit", { count: copiesIn(kit) }),
    lines: kit.map(({ card, quantity, builds, slot, isOtherPrinting }) => ({
      key: card.scryfallId,
      card,
      quantity,
      name: cardName(card.name),
      note: joined([
        slot && placeName(slot),
        isOtherPrinting ? t("swap.kitPrinting") : null,
        t("swap.neededBy", { names: builds.join(", ") }),
      ]),
    })),
  });

  const sheetGroups = (
    lines: readonly SheetLine[],
    way: Way
  ): readonly SwapWordsGroup[] =>
    GROUPS.flatMap(({ verb, title }) => {
      const here = lines.filter((line) => line.verb === verb);
      if (here.length === 0) return [];
      return [
        {
          title: t(`swap.groups.${title}`, { count: copiesIn(here) }),
          lines: here.map((line) => ({
            key: `${line.card?.scryfallId}/${line.place}/${line.to}`,
            card: line.card,
            quantity: line.quantity,
            name: cardName(line.name),
            note: joined([placeOf(line), printingOf(line, way)]),
          })),
        },
      ];
    });

  /** `2 out, 4 in · 1 to move`, or that there is nothing to swap. */
  const sheetSummary = (lines: readonly SheetLine[]): string => {
    if (lines.length === 0) return t("swap.sameAsMain");
    const count = (verb: SheetLine["verb"]) =>
      copiesIn(lines.filter((line) => line.verb === verb));
    const moves = count("MOVE");
    const counts = t("swap.sheetCounts", {
      out: count("OUT"),
      in: count("IN"),
    });
    return moves > 0
      ? `${counts} · ${t("swap.sheetMoves", { count: moves })}`
      : counts;
  };

  /** Several names in one sentence, as the language lists them. */
  const listed = (names: readonly string[]): string => format.list(names);

  return { kitGroup, sheetGroups, sheetSummary, listed };
}
