"use client";
/**
 * The state of a decklist edited as text: what the player typed, the progress of its save, and what
 * a saved list carried that the deck does not keep.
 *
 * Deck building (ui), used by `BulkEditDialog`.
 *
 * @module deck/use-edited-list
 */
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useDialogClosing } from "@/hooks/useDialogClosing";
import {
  exportToText,
  parseTextDecklist,
  type ImportResult,
} from "@/lib/deck/import";
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { TaggedLine } from "@/lib/deck/line-marks";
import type { Deck } from "@/lib/deck/types";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";

/** The list a player saves. */
export interface EditedList {
  readonly parsed: ImportResult;
  /** False while the list is still the deck's own, as shown. */
  readonly isTyped: boolean;
}

/** How a save ended. */
export type ListSaveOutcome =
  | { readonly kind: "saved" }
  /** Kept elsewhere on the page, which says where it stands: the dialog closes. */
  | { readonly kind: "handedOver" }
  | {
      readonly kind: "refused";
      readonly message: string;
      /** The deck was read again: the text goes back to it, for the player to start over. */
      readonly isTextReset?: boolean;
    };

/** Where a save stands. */
export type SaveStatus = "idle" | "saving" | "done" | "error";

/** What the list is about, and what is done with it. */
export interface EditedListHost {
  /** What to edit, as it is now. */
  readonly deck: Deck;
  readonly open: boolean;
  /** Must keep its identity across renders, as a state setter does. */
  readonly onOpenChange: (open: boolean) => void;
  /** Hears that the player started to type over the list on screen. */
  readonly onTypingStart?: () => void;
  /**
   * Saves the list, whole or not at all.
   *
   * @param tell - shows a line of progress
   */
  readonly onSave: (
    list: EditedList,
    tell: (message: string) => void
  ) => Promise<ListSaveOutcome>;
}

/**
 * The list the dialog shows before the player types. Every row the save
 * compares against is listed, so none can vanish unseen.
 */
function deckListText(deck: Deck): string {
  // CR 903.3: a commander its format does not have is one of the deck's lines.
  const listed = deckAsItsFormatReadsIt(deck);
  return exportToText(
    listed.commander,
    listed.partner,
    cardsFromZoneSource(listed),
    listed.companion
  );
}

/** The lines that name a card. */
const countOf = ({ cards, commander, partner, companion }: ImportResult) =>
  cards.length + [commander, partner, companion].filter(Boolean).length;

/** The list of `deck`, as the dialog shows it. */
export function useEditedList({
  deck,
  open,
  onOpenChange,
  onTypingStart,
  onSave,
}: EditedListHost) {
  const t = useTranslations("deck");
  // What the player typed, or null while they have typed nothing since the
  // dialog opened. The store replaces the deck object whenever a save answers
  // with a new version or a queued row write settles; typed text must outlive
  // those, while an untouched list follows them to show the deck as it is.
  const [typedText, setTypedText] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState("");
  // What a saved list carried that the deck does not keep: its tags, its lines with 0 copies.
  const [taggedLines, setTaggedLines] = useState<readonly TaggedLine[]>([]);
  const [zeroCopyNames, setZeroCopyNames] = useState<readonly string[]>([]);
  // Runs once the dialog has closed, or as it reopens before that, so it
  // always opens on the deck as it is, without the text typed before a close.
  const resetContent = useCallback(() => {
    setTypedText(null);
    setStatus("idle");
    setMessage("");
    setTaggedLines([]);
    setZeroCopyNames([]);
  }, []);
  const closing = useDialogClosing(open, onOpenChange, resetContent);

  const deckText = useMemo(
    () => (open ? deckListText(deck) : ""),
    [open, deck]
  );
  const text = typedText ?? deckText;

  const refuse = (reason: string) => {
    setStatus("error");
    setMessage(reason);
  };

  const save = async () => {
    if (!text.trim()) return;
    setStatus("saving");
    setMessage(t("bulkEdit.saving"));

    const parsed = parseTextDecklist(text);
    const cardCount = countOf(parsed);
    if (cardCount === 0) return refuse(t("import.noCardsFound"));

    const outcome = await onSave(
      { parsed, isTyped: typedText !== null },
      setMessage
    );
    switch (outcome.kind) {
      case "refused":
        if (outcome.isTextReset) setTypedText(null);
        return refuse(outcome.message);
      case "handedOver":
        return closing.close();
      case "saved":
        break;
      default: {
        const unknown: never = outcome;
        return unknown;
      }
    }

    setStatus("done");
    setMessage(t("bulkEdit.saved", { count: cardCount }));
    const { taggedLines: tagged = [], zeroCopyNames: zeroCopies = [] } = parsed;
    if (tagged.length > 0 || zeroCopies.length > 0) {
      // Named under the saved line, which stays until the player has read it.
      setTaggedLines(tagged);
      setZeroCopyNames(zeroCopies);
      return;
    }
    closing.closeSoon();
  };

  return {
    text,
    type: (typed: string) => {
      if (typedText === null) onTypingStart?.();
      setTypedText(typed);
    },
    status,
    message,
    taggedLines,
    zeroCopyNames,
    save,
    close: closing.close,
  };
}
