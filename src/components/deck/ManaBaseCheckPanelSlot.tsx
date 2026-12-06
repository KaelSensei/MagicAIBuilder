"use client";
/**
 * Lazy entry to the Stats panel's Mana base check (I-58 slice 3, I-71
 * slice 7).
 *
 * Deck building (ui). `DeckStats` renders this slot instead of
 * `ManaBaseCheckPanel`: the check sits below the Stats panel's first screen,
 * so its sections and reference lines arrive in a chunk of their own instead
 * of the builder's first load (`perf-budgets.json`). The builder still
 * computes the check (`buildManaBaseCheck`); only its rendering waits.
 *
 * @module deck/ManaBaseCheckPanelSlot
 */
import dynamic from "next/dynamic";

/**
 * `ManaBaseCheckPanel`, loaded on demand, with the same props.
 *
 * Until the chunk arrives the section renders nothing; it appears in place,
 * before Mana Alignment, as soon as the chunk lands.
 */
export const ManaBaseCheckPanelSlot = dynamic(
  () =>
    import("./ManaBaseCheckPanel").then((module) => module.ManaBaseCheckPanel),
  { loading: () => null }
);
