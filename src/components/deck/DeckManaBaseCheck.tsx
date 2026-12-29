"use client";
/**
 * The Mana base check of a deck, worked out and drawn (I-58 slice 3, I-71
 * slice 7).
 *
 * Deck building (ui). `ManaBaseCheckPanelSlot` loads this module on demand, so
 * the check's rules (Karsten's formula and Deck Lab's card classifier) arrive
 * with the panel that shows them and stay out of the builder's first load.
 * Not responsible for: the figures (`lib/deck/mana-base-check.ts`) or how they
 * are drawn (`ManaBaseCheckPanel`).
 *
 * @module deck/DeckManaBaseCheck
 */
import { useMemo } from "react";
import {
  buildManaBaseCheck,
  type ManaBaseCheckInput,
} from "@/lib/deck/mana-base-check";
import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";

/** The deck, and the average the Stats panel shows, so both show one figure. */
export function DeckManaBaseCheck({
  deck,
  averageManaValue,
}: ManaBaseCheckInput) {
  const check = useMemo(
    () => buildManaBaseCheck({ deck, averageManaValue }),
    [deck, averageManaValue]
  );
  return <ManaBaseCheckPanel check={check} />;
}
