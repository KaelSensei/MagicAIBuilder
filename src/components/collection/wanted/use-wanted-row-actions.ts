"use client";
/**
 * What the buttons of the wanted cards do: which card is being changed, the words said and where the
 * focus goes after each.
 *
 * Collection context (ui). A move or a removal that is refused is said in a toast: the line pressed
 * may be far from the top of the page.
 *
 * @module components/collection/wanted/use-wanted-row-actions
 */
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import type { WantedListWrites } from "@/hooks/useWantedList";
import {
  changeBetween,
  type FormPrinting,
} from "@/lib/collection/wanted/wanted-form";
import type { WantedFields } from "@/lib/collection/wanted/wanted-item";
import type { WantedRow } from "@/lib/collection/wanted/wanted-list";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import type { Direction } from "@/lib/collection/wanted/wanted-list-view";

/** The id of an item's Edit button. */
export const editButtonId = (itemId: string) => `edit-wanted-${itemId}`;

interface WantedRowPorts {
  readonly total: number;
  readonly writes: WantedListWrites;
  /** Says a sentence to a screen reader. */
  readonly onSay: (sentence: string) => void;
}

/** @returns the item being changed, and the presses */
export function useWantedRowActions({ total, writes, onSay }: WantedRowPorts) {
  const t = useTranslations("collection.wanted");
  const [editedId, setEditedId] = useState<string | null>(null);
  /** The item whose Edit button takes the focus next: a new object each time, for the same one twice. */
  const [focusNext, setFocusNext] = useState<{ readonly id: string } | null>(
    null
  );
  useEffect(() => {
    if (focusNext) document.getElementById(editButtonId(focusNext.id))?.focus();
  }, [focusNext]);

  const report = (name: string, why: WantedRefusal | null) => {
    if (why === null) return;
    const words = `${name} — ${t(`refused.${why}`)}`;
    useToastStore.getState().add("error", words);
  };
  const closeForm = ({ item }: WantedRow) => {
    setEditedId(null);
    setFocusNext({ id: item.id });
  };

  return {
    editedId,
    edit: ({ item }: WantedRow) => setEditedId(item.id),
    closeForm,

    move: async ({ item }: WantedRow, direction: Direction) => {
      const made = writes.move(item.id, direction);
      if (!made) return;
      onSay(t("moved", { name: item.cardName, place: made.place, total }));
      report(item.cardName, await made.saved);
    },

    remove: async ({ item }: WantedRow) =>
      report(item.cardName, await writes.remove(item.id)),

    /** @returns why the card was not put back, or null */
    undo: async ({ item }: WantedRow): Promise<WantedRefusal | null> => {
      const outcome = await writes.restore();
      if (outcome.kind === "refused") return outcome.why;
      onSay(t("restored", { name: item.cardName }));
      const back = outcome.kind === "added" ? outcome.row.item : outcome.item;
      setFocusNext({ id: back.id });
      return null;
    },

    /** @returns why the changes were not saved, or null once the form has closed */
    save: async (
      row: WantedRow,
      fields: WantedFields,
      printing: FormPrinting
    ): Promise<WantedRefusal | null> => {
      const change = changeBetween(row, fields, printing.scryfallId);
      if (change) {
        const outcome = await writes.change(row.item.id, change);
        if (outcome.kind === "refused") return outcome.why;
      }
      closeForm(row);
      return null;
    },
  };
}
