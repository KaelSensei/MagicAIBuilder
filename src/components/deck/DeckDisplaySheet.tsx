"use client";
/**
 * The phone's sheet of the deck's display controls (I-117): find a card, select
 * several, sort, group, fold, list or grid. A wider screen shows the same
 * controls in the bars above the cards.
 *
 * Deck building (ui), loaded on demand by `DeckDisplaySheetSlot`. It holds no
 * state: the sort and the grouping are the deck store's, the view is the
 * browser's preferences, and `MainZoneToolbar` holds the filter and the
 * selection.
 *
 * @module deck/DeckDisplaySheet
 */
import * as Dialog from "@radix-ui/react-dialog";
import { CheckSquare, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CollectionBadgesToggle } from "@/components/deck/CollectionBadgesToggle";
import { DeckLayoutControls } from "@/components/deck/DeckLayoutControls";
import { FoldAllGroupsButton } from "@/components/deck/FoldAllGroupsButton";
import { GroupButtons, SortButtons } from "@/components/deck/SortGroupToolbar";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";

/** A control of the toolbar that closes the sheet: its bar opens above the cards. */
export interface SheetToggle {
  /** Whether its bar is open. */
  readonly isOn: boolean;
  /** Closes the sheet, then opens or closes the bar. */
  readonly onPress: () => void;
}

/** What the toolbar hands to the sheet. */
export interface DeckDisplaySheetProps {
  readonly deckId: string;
  /** The keys of the groups the player can fold. */
  readonly groupKeys: readonly string[];
  /** The in-deck filter; absent when the deck holds nothing to find. */
  readonly find?: SheetToggle;
  /** The selection of several cards; absent when there is nothing to select. */
  readonly select?: SheetToggle;
  readonly onClose: () => void;
}

/** Every button of the sheet is a 44 px target (I-117 requirement 6.1). */
const BODY_CLASS =
  "space-y-4 px-4 py-4 safe-pb-4 [&_button]:min-h-11 [&_button]:min-w-11 [&_button]:text-sm";

const NAME_CLASS = "mb-1 text-xs text-[var(--text-secondary)]";

/** One kind of choice, under its name. */
function Choice({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={NAME_CLASS}>{name}</legend>
      {children}
    </fieldset>
  );
}

/** The controls themselves, from what a player looks for to how the cards show. */
function DisplayControls({
  deckId,
  groupKeys,
  find,
  select,
}: Omit<DeckDisplaySheetProps, "onClose">) {
  const t = useTranslations("builder");
  return (
    <div className={BODY_CLASS}>
      <div className="flex flex-wrap gap-2">
        {find && (
          <ToolbarToggle
            icon={Search}
            label={t("deckFilter.toggle")}
            isOn={find.isOn}
            aria-pressed={find.isOn}
            onClick={find.onPress}
          />
        )}
        {select && (
          <ToolbarToggle
            icon={CheckSquare}
            label={t("selection.toggle")}
            isOn={select.isOn}
            aria-pressed={select.isOn}
            onClick={select.onPress}
          />
        )}
        <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        <CollectionBadgesToggle />
      </div>
      <Choice name={t("sort.sortBy")}>
        <SortButtons />
      </Choice>
      <Choice name={t("sort.groupBy")}>
        <GroupButtons />
      </Choice>
      <div>
        {/* The control names itself to a screen reader. */}
        <p aria-hidden="true" className={NAME_CLASS}>
          {t("viewMode.layout")}
        </p>
        {/* The grid's second line has its room, so no button moves under the thumb. */}
        <div className="flex min-h-26 flex-wrap content-start items-center gap-2">
          <DeckLayoutControls />
        </div>
      </div>
    </div>
  );
}

/** The sheet, open for as long as it is mounted. */
export function DeckDisplaySheet({
  onClose,
  ...controls
}: DeckDisplaySheetProps) {
  const t = useTranslations("builder");
  const tCommon = useTranslations("common");
  const { onOpenAutoFocus, onCloseAutoFocus } = useDialogFocusReturn();
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={(event) => {
            // The filter's field or the selection bar has taken the focus.
            if (document.activeElement !== document.body)
              event.preventDefault();
            else onCloseAutoFocus(event);
          }}
          className={cn(
            DIALOG_POSITION,
            "rounded-t-xl border border-[var(--line)] bg-[var(--surface)] sm:max-w-md sm:rounded-xl"
          )}
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] py-1 pr-2 pl-4">
            <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
              {t("viewMode.toolbar")}
            </Dialog.Title>
            <Dialog.Close
              aria-label={tCommon("actions.close")}
              className={cn(
                DIALOG_CLOSE_TARGET,
                "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <DisplayControls {...controls} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
