"use client";
/**
 * The quick-add palette: type a card name, a Commander role or a sentence,
 * read the Scryfall query, and add a result without closing.
 *
 * Card catalog, quick add (I-37 slices 11.4 and 22). The Name, By Set and By
 * Color search is a different surface and stays the default. A sentence is
 * rules text only in the Rules text reading; the model that writes a query
 * from a description stays in the search panel (I-14). Enter adds to the main
 * deck, Shift+Enter to the sideboard, Alt+Enter to considering. The player's
 * decks whose name matches the line come after the cards, and Enter on one
 * opens it (slice 23).
 *
 * This module composes the dialog. The highlight, the "added" line and the
 * keys live in `useQuickAddPalette`; the reading switch and the status line
 * are their own components.
 *
 * Not responsible for: running the search. The host passes the cards.
 *
 * @module search/QuickAddPalette
 */
import { useCallback, useId, useRef, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import type { DeckZone } from "@/lib/deck/types";
import {
  planQuickAddQuery,
  type QuickAddReading,
  type QuickAddScope,
} from "@/lib/search/quick-add-query";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { QuickAddLine } from "@/components/search/QuickAddLine";
import { QuickAddResultList } from "@/components/search/QuickAddResultList";
import {
  QuickAddPhaseMessage,
  type QuickAddPhase,
} from "@/components/search/QuickAddPhaseMessage";
import { QuickAddFoundLine } from "@/components/search/QuickAddFoundLine";
import { QuickAddReadingSwitch } from "@/components/search/QuickAddReadingSwitch";
import {
  quickAddOptionId,
  useQuickAddPalette,
} from "@/components/search/useQuickAddPalette";

export type { QuickAddPhase } from "@/components/search/QuickAddPhaseMessage";

/** The line, its reading and its results, which the host owns, and the add action. */
export interface QuickAddPaletteProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly reading: QuickAddReading;
  readonly onReadingChange: (reading: QuickAddReading) => void;
  readonly scope: QuickAddScope;
  readonly cards: readonly ScryfallCard[];
  readonly phase: QuickAddPhase;
  readonly onAdd: (card: ScryfallCard, zone: DeckZone) => void;
}

/**
 * The palette dialog.
 *
 * @param props - The line, the reading, the deck scope, the results and the add action
 * @returns The dialog while it is open
 */
export function QuickAddPalette(props: QuickAddPaletteProps) {
  const t = useTranslations("search");
  const listId = useId();
  const line = useRef<HTMLInputElement>(null);
  const placeFocus = usePlaceFocusOnLine(line, props.open);
  const state = useQuickAddPalette(props);
  const plan = planQuickAddQuery({
    text: props.text,
    reading: props.reading,
    scope: props.scope,
  });

  return (
    <Modal
      open={props.open}
      onClose={() => props.onOpenChange(false)}
      title={t("quickAdd.title")}
      maxWidth="max-w-xl"
      placeFocus={placeFocus}
    >
      <div className="space-y-3 px-5 py-4">
        <QuickAddLine
          ref={line}
          text={props.text}
          onTextChange={state.onTextChange}
          expanded={state.options.length > 0}
          listId={listId}
          aria-activedescendant={
            state.active ? quickAddOptionId(state.active) : undefined
          }
          onKeyDown={state.onKeyDown}
        />
        <QuickAddReadingSwitch
          reading={props.reading}
          onChange={props.onReadingChange}
        />
        {plan.kind !== "idle" && (
          <p className="truncate font-mono text-xs text-[var(--text-secondary)]">
            {t("executedQuery", { query: plan.query })}
          </p>
        )}
        <p className="text-xs text-[var(--text-secondary)]">
          {t("quickAdd.hint")}
        </p>
        <QuickAddPhaseMessage phase={props.phase} />
        {state.notice && (
          <output className="block text-sm text-[var(--accent-text)]">
            {state.notice}
          </output>
        )}
        <QuickAddResultList
          listId={listId}
          options={state.options}
          activeKey={state.active?.key}
          onChoose={state.choose}
        />
        {state.decksIncomplete && (
          <p className="text-xs text-[var(--text-secondary)]">
            {t("quickAdd.decksIncomplete")}
          </p>
        )}
        <QuickAddFoundLine phase={props.phase} options={state.options} />
      </div>
    </Modal>
  );
}

/**
 * Starts the player on the line, so that the letters after Ctrl+K are typed there.
 *
 * What an earlier opening left is selected, and typing replaces it. A palette that mounts already
 * open takes over from the line of `QuickAddPaletteSlot` in the middle of a word, so there the
 * caret goes after what is typed.
 *
 * @param line - the line's input
 * @param open - whether the palette is open
 * @returns the `placeFocus` of the palette's `Modal`
 */
function usePlaceFocusOnLine(
  line: RefObject<HTMLInputElement | null>,
  open: boolean
): () => void {
  const takesOver = useRef(open);
  return useCallback(() => {
    line.current?.focus();
    if (takesOver.current) {
      const end = line.current?.value.length ?? 0;
      line.current?.setSelectionRange(end, end);
    } else {
      line.current?.select();
    }
    takesOver.current = false;
  }, [line]);
}
