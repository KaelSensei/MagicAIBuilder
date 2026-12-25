"use client";
/**
 * One on-theme alternative: the card, the handle and the role it matched, and
 * the add to the main deck with its undo.
 *
 * Deck analysis (ui), I-102 requirements 4.2 and 4.3. The add is the editor's
 * own (`addCard`), so the copy limit, the owned printing, the save and the undo
 * entry are those of any other add, and nothing is replaced. The undo is the
 * editor's too: a phone has no Ctrl+Z, so it is offered here while this add is
 * the deck's last change.
 *
 * @module components/deck/ThemeAlternativeRow
 */
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Plus, Undo2 } from "lucide-react";
import { ManaCostWithWords } from "@/components/card/ManaCostWithWords";
import { Button } from "@/components/ui/Button";
import { isAtCopyLimit } from "@/lib/deck/at-copy-limit";
import { copiesCountedFor } from "@/lib/deck/counted-copies";
import { useDeckStore } from "@/lib/deck/store";
import type { ThemeAlternative } from "@/lib/deck/theme-alternatives";
import type { DeckTheme, FieldEvidence } from "@/lib/deck/theme-match";
import type { RoleCategory } from "@/lib/deck/theme-role";
import type { Deck } from "@/lib/deck/types";
import { useHandleName } from "./use-handle-name";

const EVIDENCE_CLASS = "block text-xs break-words text-[var(--text-secondary)]";
/** 44 px both ways on a coarse pointer (I-117 requirement 6.1). */
const ACTION_CLASS =
  "shrink-0 px-2 py-1 text-xs aria-disabled:opacity-60 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11";

interface ThemeAlternativeRowProps {
  readonly alternative: ThemeAlternative;
  readonly category: RoleCategory;
  readonly theme: DeckTheme;
  readonly deck: Deck;
}

/** The card's row; it can hold the focus, which a press on the search hands to it. */
export function ThemeAlternativeRow({
  alternative,
  category,
  theme,
  deck,
}: ThemeAlternativeRowProps) {
  const t = useTranslations("builder.theme");
  const tCategory = useTranslations("builder.categories");
  const handleName = useHandleName();
  const { card, manaCost, handles, role } = alternative;
  const matched = (criterion: string, { field, excerpt }: FieldEvidence) =>
    t("alternatives.matched", {
      criterion,
      evidence: t("evidence", { field: t(`fields.${field}`), excerpt }),
    });

  return (
    <li
      tabIndex={-1}
      className="flex flex-col gap-1 py-2 text-sm text-[var(--text-primary)]"
    >
      <span className="flex flex-wrap items-center gap-x-2">
        <span className="min-w-0 break-words">{card.name}</span>
        <ManaCostWithWords manaCost={manaCost} />
      </span>
      {theme.handles.map((handle, index) => {
        const evidence = handles.find((found) => found.handleIndex === index);
        return evidence ? (
          <span
            key={`${handle.kind}:${handle.value}`}
            className={EVIDENCE_CLASS}
          >
            {matched(handleName(handle), evidence)}
          </span>
        ) : null;
      })}
      <span className={EVIDENCE_CLASS}>
        {matched(tCategory(category), role)}
      </span>
      <AddWithUndo card={card} deck={deck} />
    </li>
  );
}

/** Adds one copy to the main deck, says the deck holds the card, and takes the add back. */
function AddWithUndo({
  card,
  deck,
}: Pick<ThemeAlternative, "card"> & { readonly deck: Deck }) {
  const t = useTranslations("builder.theme.alternatives");
  const addButton = useRef<HTMLButtonElement>(null);
  const addCard = useDeckStore((state) => state.addCard);
  const undo = useDeckStore((state) => state.undo);
  const isLastChange = useDeckStore((state) => {
    const last = state.undoStack.at(-1);
    return (
      last?.type === "ADD_CARD" &&
      last.deckId === deck.id &&
      last.card.name === card.name
    );
  });
  const isFull = isAtCopyLimit(deck, card, "main");
  const isHeld = copiesCountedFor(deck, card.name, "main") > 0;

  return (
    <span className="flex flex-wrap items-center gap-2">
      <Button
        ref={addButton}
        variant="secondary"
        className={ACTION_CLASS}
        aria-label={t("addCard", { name: card.name })}
        aria-disabled={isFull}
        onClick={() => {
          // One copy, stated, so that a basic land the deck holds is raised too.
          if (!isFull) void addCard(card, { quantity: 1 });
        }}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {t("add")}
      </Button>
      <output className="text-xs text-[var(--text-secondary)]">
        {isHeld ? t("inDeck") : null}
      </output>
      {isLastChange ? (
        <Button
          variant="ghost"
          className={ACTION_CLASS}
          aria-label={t("undoAdd", { name: card.name })}
          onClick={() => {
            addButton.current?.focus();
            void undo();
          }}
        >
          <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          {t("undo")}
        </Button>
      ) : null}
    </span>
  );
}
