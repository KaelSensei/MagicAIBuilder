"use client";
/**
 * Offers the open deck's "select every card" to quick add's commands (I-37
 * slice 22).
 *
 * Deck building (ui state). The selection lives in the editor, and Ctrl+A or ⌘A
 * reaches it only with the focus in the deck; the palette is elsewhere on the
 * page, so the editor leaves the action in the UI store while it can act.
 *
 * @module hooks/useSelectAllCommand
 */
import { useEffect, useRef } from "react";
import { useUIStore } from "@/lib/ui/store";

/**
 * Keeps the action in the UI store while there is one and the editor is there.
 *
 * @param selectAll - ticks every card, as Ctrl+A does; null when the deck shows
 *   no card to tick
 */
export function useSelectAllCommand(selectAll: (() => void) | null): void {
  const setSelectAllCards = useUIStore((s) => s.setSelectAllCards);
  // The editor makes the action anew at each render; the store keeps one.
  const latest = useRef(selectAll);
  useEffect(() => {
    latest.current = selectAll;
  });
  const isOffered = selectAll !== null;
  useEffect(() => {
    if (!isOffered) return;
    setSelectAllCards(() => latest.current?.());
    return () => setSelectAllCards(null);
  }, [isOffered, setSelectAllCards]);
}
