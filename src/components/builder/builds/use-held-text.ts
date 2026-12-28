"use client";
/**
 * A change the main build overtook, in the player's words (I-55 4.2).
 *
 * Deck building (ui), for the build's screen and its comparison.
 *
 * @module builder/builds/use-held-text
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import type { HeldChange } from "@/lib/deck/builds/build-view";

/** One key for one line or slot. */
export const heldKey = (held: HeldChange): string =>
  held.target === "line" ? `${held.zone}/${held.name}` : held.slot;

/** @returns what the change is about, and the sentence for it */
export function useHeldText() {
  const t = useTranslations("builder.builds");
  const lookUp = useLocalizedDeckLookup();
  const nameOf = (change: HeldChange): string =>
    change.target === "line"
      ? (lookUp(change.name)?.name ?? change.name)
      : t(`slots.${change.slot}`);
  const lineInWords = (change: Extract<HeldChange, { target: "line" }>) => {
    const { wantedQuantity: wanted, mainQuantity: main } = change;
    const line = { name: nameOf(change), zone: t(`zones.${change.zone}`) };
    if (change.isOtherPrinting && wanted === main) {
      return t("held.printing", line);
    }
    const copies = t("held.line", { ...line, wanted, main });
    return change.isOtherPrinting
      ? `${copies} ${t("held.printingToo")}`
      : copies;
  };
  const inWords = (change: HeldChange): string =>
    change.target === "line"
      ? lineInWords(change)
      : t("held.slot", {
          slot: nameOf(change),
          wanted: change.wantedName ?? t("slots.empty"),
          main: change.mainName ?? t("slots.empty"),
        });
  return { nameOf, inWords };
}
