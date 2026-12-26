"use client";
/**
 * The phone's More sheet (I-37 requirement 11.2): what a player does with the
 * open deck beside editing its cards, each action with its name.
 *
 * Deck building (ui), loaded on demand by `BuilderMoreSheetSlot`. The page owns
 * what each action does. Comparing decks happens in the sheet itself, with the
 * panel of My Decks.
 *
 * @module components/builder/BuilderMoreSheet
 */
import {
  ArrowLeftRight,
  BarChart3,
  Dices,
  Download,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import {
  DeckComparisonPanel,
  type DeckOption,
} from "@/components/deck/DeckComparisonPanel";
import { PhoneSheet } from "@/components/ui/PhoneSheet";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";

/** What the builder hands to the sheet. */
export interface BuilderMoreSheetProps {
  /** The deck open in the builder. */
  readonly deckId: string;
  /** Each closes the sheet, then acts. */
  readonly onStatistics: () => void;
  readonly onPlaytest: () => void;
  readonly onExport: () => void;
  /** Absent for a guest's deck, which has no address to share. */
  readonly onShare?: () => void;
  readonly onClose: () => void;
  /**
   * The title bar's other actions. From `sm` up the title bar has the room to
   * show them itself, and the sheet leaves them out.
   */
  readonly children: ReactNode;
}

interface SheetActionProps {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly onPress: () => void;
}

/** One line of the sheet. */
function SheetAction({ icon: Icon, label, onPress }: SheetActionProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-2 text-left text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)]"
    >
      <Icon
        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
        aria-hidden="true"
      />
      {label}
    </button>
  );
}

/** Gives the title bar's own buttons the look of {@link SheetAction}, their label shown. */
const TITLE_ACTIONS_CLASS =
  "mt-2 flex flex-col border-t border-[var(--line)] pt-2 sm:hidden [&_span.hidden]:inline [&>button]:min-h-11 [&>button]:justify-start [&>button]:gap-3 [&>button]:text-sm [&>button>span]:text-[var(--text-primary)] [&>button>svg]:h-4 [&>button>svg]:w-4 [&>div]:ml-0 [&>div]:min-h-11 [&>div]:border-l-0 [&>div]:pl-2";

/** The saved decks a player can compare, the open one first; none for a guest's deck. */
function useComparableDecks(deckId: string): readonly DeckOption[] {
  const decks = useDeckStore((s) => s.decks);
  if (isGuestDeckId(deckId)) return [];
  const others = Object.values(decks).filter(
    ({ id }) => id !== deckId && !isGuestDeckId(id)
  );
  const open = decks[deckId];
  return open ? [open, ...others] : others;
}

/** The sheet, open for as long as it is mounted. */
export function BuilderMoreSheet({
  deckId,
  onStatistics,
  onPlaytest,
  onExport,
  onShare,
  onClose,
  children,
}: BuilderMoreSheetProps) {
  const t = useTranslations("builder");
  const tDeck = useTranslations("deck");
  const [isComparing, setIsComparing] = useState(false);
  const comparable = useComparableDecks(deckId);

  if (isComparing) {
    return (
      <PhoneSheet title={tDeck("comparison.toggle")} onClose={onClose}>
        <div className="px-4 py-4 safe-pb-4 [&_button]:min-h-11 [&_select]:min-h-11">
          <DeckComparisonPanel decks={comparable} />
        </div>
      </PhoneSheet>
    );
  }
  return (
    <PhoneSheet title={t("actionLabels.moreActions")} onClose={onClose}>
      <div className="px-2 py-2 safe-pb-2">
        <div className="flex flex-col">
          <SheetAction
            icon={BarChart3}
            label={t("phoneToolbar.statistics")}
            onPress={onStatistics}
          />
          <SheetAction
            icon={Dices}
            label={t("actionLabels.playtest")}
            onPress={onPlaytest}
          />
          {onShare && (
            <SheetAction
              icon={Share2}
              label={tDeck("share.share")}
              onPress={onShare}
            />
          )}
          {comparable.length > 1 && (
            <SheetAction
              icon={ArrowLeftRight}
              label={tDeck("comparison.toggle")}
              onPress={() => setIsComparing(true)}
            />
          )}
          <SheetAction
            icon={Download}
            label={t("actionLabels.export")}
            onPress={onExport}
          />
        </div>
        <div className={TITLE_ACTIONS_CLASS}>{children}</div>
      </div>
    </PhoneSheet>
  );
}
