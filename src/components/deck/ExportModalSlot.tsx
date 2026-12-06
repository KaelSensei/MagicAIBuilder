"use client";
/**
 * Lazy entry to the builder's export dialog (I-71 slice 7).
 *
 * Deck building (ui). The builder page renders this slot instead of
 * `ExportModal`, so the export formats and their checks arrive in a chunk of
 * their own instead of the page's first load (`perf-budgets.json`), as
 * `HeaderDeckActionsSlot` does for the header's deck actions.
 *
 * @module deck/ExportModalSlot
 */
import dynamic from "next/dynamic";

/**
 * `ExportModal`, loaded on demand, with the same props: the builder mounts it
 * only once the player asks for an export.
 *
 * Until the chunk arrives it renders nothing; the export stays asked for in
 * the UI store, and the dialog opens, with focus inside, as soon as the chunk
 * lands.
 */
export const ExportModalSlot = dynamic(
  () => import("./ExportModal").then((module) => module.ExportModal),
  { loading: () => null }
);
