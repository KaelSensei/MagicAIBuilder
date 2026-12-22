"use client";
/**
 * The battlefield: every permanent in play, the tokens the deck can make, and the selection that
 * acts on several permanents at once (I-07, US-07-115).
 *
 * Context: playtest, the UI. `PlaytestModal` holds the selection (`useBattlefieldSelection`) and
 * passes it here. "Select several" offers a checkbox per permanent, for a thumb and the keyboard;
 * Ctrl or ⌘ and a click on a card is the mouse's shortcut to the same selection.
 * Not responsible for: one permanent's card and buttons (`BattlefieldPermanent`) or the group
 * actions (`BattlefieldGroupActions`).
 *
 * @module components/playtest/BattlefieldZone
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ListChecks, Plus } from "lucide-react";
import { BattlefieldGroupActions } from "@/components/playtest/BattlefieldGroupActions";
import {
  BattlefieldPermanent,
  type PermanentActions,
} from "@/components/playtest/BattlefieldPermanent";
import { focusedPlaytestCard } from "@/components/playtest/key-targets";
import type { BattlefieldSelection } from "@/components/playtest/useBattlefieldSelection";
import { Button } from "@/components/ui/Button";
import type { TokenLibraryEntry } from "@/lib/deck/token-library";
import type { BattlefieldCard } from "@/lib/playtest/engine";

interface BattlefieldZoneProps extends PermanentActions {
  readonly battlefield: readonly BattlefieldCard[];
  readonly selection: BattlefieldSelection;
  readonly requiredTokens: readonly TokenLibraryEntry[];
  readonly onCreateToken: (token: TokenLibraryEntry) => void;
}

/**
 * The battlefield zone. When the player stops selecting, the focus goes back to the "Select
 * several" button, since the control that had it is gone.
 */
export function BattlefieldZone({
  battlefield,
  selection,
  requiredTokens,
  onCreateToken,
  ...actions
}: BattlefieldZoneProps) {
  const t = useTranslations("playtest.battlefield");
  const { isSelecting, selectedIds, start, stop, toggle } = selection;
  const selectButton = useFocusAfter(isSelecting);
  const cardGrid = useModifierClick(toggle);
  const selected = new Set(selectedIds);

  return (
    <div className="space-y-3 rounded-xl bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {t("title", { count: battlefield.length })}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {battlefield.length > 0 && (
            <Button
              ref={selectButton}
              variant={isSelecting ? "primary" : "secondary"}
              aria-pressed={isSelecting}
              onClick={isSelecting ? stop : start}
              className="px-2 py-1 text-xs"
            >
              <ListChecks size={12} aria-hidden="true" />
              {t("select")}
            </Button>
          )}
          <TokenAdder tokens={requiredTokens} onCreateToken={onCreateToken} />
        </div>
      </div>
      {battlefield.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
          {t("empty")}
        </p>
      ) : (
        <div
          ref={cardGrid}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
        >
          {battlefield.map((card) => (
            <BattlefieldPermanent
              key={card.id}
              card={card}
              actions={actions}
              choice={
                isSelecting
                  ? { isSelected: selected.has(card.id), onToggle: toggle }
                  : undefined
              }
            />
          ))}
        </div>
      )}
      {isSelecting && (
        <BattlefieldGroupActions
          battlefield={battlefield}
          selection={selection}
        />
      )}
    </div>
  );
}

/** Adds one of the tokens the deck's cards can make; nothing when they make none. */
function TokenAdder({
  tokens,
  onCreateToken,
}: {
  readonly tokens: readonly TokenLibraryEntry[];
  readonly onCreateToken: (token: TokenLibraryEntry) => void;
}) {
  const t = useTranslations("playtest.battlefield");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedToken = tokens[selectedIndex];
  if (!selectedToken) return null;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <select
        value={selectedIndex}
        onChange={(event) => setSelectedIndex(Number(event.target.value))}
        aria-label={t("tokenChoice")}
        className="min-w-0 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs text-[var(--text-primary)]"
      >
        {tokens.map((token, index) => (
          <option
            key={`${token.kind}-${token.name}-${token.power ?? ""}`}
            value={index}
          >
            {[token.power, token.name].filter(Boolean).join(" ")}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onCreateToken(selectedToken)}
        className="flex shrink-0 items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 text-xs text-[var(--accent-text)] transition-colors hover:bg-[var(--surface-hover)]"
      >
        <Plus size={12} aria-hidden="true" />
        {t("addToken")}
      </button>
    </div>
  );
}

/** A ref for the button that takes the focus when `isActive` goes from true to false. */
function useFocusAfter(isActive: boolean) {
  const button = useRef<HTMLButtonElement>(null);
  const wasActive = useRef(false);

  useEffect(() => {
    if (wasActive.current && !isActive)
      button.current?.focus({ preventScroll: true });
    wasActive.current = isActive;
  }, [isActive]);

  return button;
}

/**
 * A ref for the element whose permanents turn on a Ctrl-click or a ⌘-click.
 *
 * A native listener on the container: the shortcut repeats what the checkboxes do, so it must not
 * make each card one more control. A click on a card's own button or checkbox stays with it.
 */
function useModifierClick(onToggle: (cardId: string) => void) {
  return useCallback(
    (container: HTMLElement | null) => {
      if (container === null) return undefined;
      const handleClick = (event: MouseEvent): void => {
        if (!event.ctrlKey && !event.metaKey) return;
        if (!(event.target instanceof Element)) return;
        if (event.target.closest("button, label") !== null) return;
        const card = focusedPlaytestCard(event.target);
        if (card !== null) onToggle(card.cardId);
      };
      container.addEventListener("click", handleClick);
      return () => container.removeEventListener("click", handleClick);
    },
    [onToggle]
  );
}
