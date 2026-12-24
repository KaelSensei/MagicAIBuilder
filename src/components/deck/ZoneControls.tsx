"use client";
/**
 * The controls above the cards of each zone: the main zone's sort, group, find,
 * select and fold, and a side zone's "Find a card" (I-37 slice 6).
 *
 * Deck building (ui), drawn by `MainZoneToolbar`, which holds the filter bar
 * and the selection bar these controls open.
 *
 * @module deck/ZoneControls
 */
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { DeckDisplaySheetSlot } from "@/components/deck/DeckDisplaySheetSlot";
import { FoldAllGroupsButton } from "@/components/deck/FoldAllGroupsButton";
import {
  SelectSeveralButton,
  type useSelectionBar,
} from "@/components/deck/MainSelectionBarSlot";
import { SortGroupToolbar } from "@/components/deck/SortGroupToolbar";
import { ToolbarToggle } from "@/components/deck/ToolbarToggle";
import { cn } from "@/components/ui/utils";
import type { DeckDisplaySheetProps, SheetToggle } from "./DeckDisplaySheet";

/** The phone's sheet of the toolbar's controls, and the button that opens it. */
export interface DisplaySheetState {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly buttonRef: RefObject<HTMLButtonElement | null>;
}

interface ToolbarSheetProps extends DeckDisplaySheetProps {
  readonly isOpen: boolean;
}

/** The phone's sheet, which closes before "Find a card" or "Select several" acts. */
function ToolbarSheet({ isOpen, find, select, ...sheet }: ToolbarSheetProps) {
  /** The sheet's focus trap would hold the focus that the opened bar takes. */
  const closingFirst = (toggle: SheetToggle | undefined) =>
    toggle && {
      isOn: toggle.isOn,
      onPress: () => {
        flushSync(sheet.onClose);
        toggle.onPress();
      },
    };
  return (
    <DeckDisplaySheetSlot
      {...sheet}
      open={isOpen}
      find={closingFirst(find)}
      select={closingFirst(select)}
    />
  );
}

/** What "Find a card" needs, in any zone. */
interface FindCardButtonProps {
  readonly ref: RefObject<HTMLButtonElement | null>;
  /** Whether the fields are open. */
  readonly isOn: boolean;
  readonly "aria-controls": string;
  readonly onClick: () => void;
}

/** Opens the filter's fields, and closes them. */
function FindCardButton(button: FindCardButtonProps) {
  const t = useTranslations("builder.deckFilter");
  return (
    <ToolbarToggle
      {...button}
      icon={Search}
      label={t("toggle")}
      aria-expanded={button.isOn}
    />
  );
}

/** A side zone's line: "Find a card", which gives its place to the open bar on a phone. */
export function SideZoneControls(find: FindCardButtonProps) {
  return (
    <div
      className={cn(
        "flex border-b border-[var(--line)] px-3 py-1.5 max-sm:px-1 max-sm:py-0",
        find.isOn && "max-sm:hidden"
      )}
    >
      <FindCardButton {...find} />
    </div>
  );
}

interface MainZoneControlsProps {
  readonly deckId: string;
  readonly display: DisplaySheetState;
  /** The keys of the groups the player can fold. */
  readonly groupKeys: readonly string[];
  /** "Find a card"; absent when the zone holds nothing to find. */
  readonly find?: FindCardButtonProps;
  /** The selection of several cards; absent when there is nothing to select. */
  readonly selecting?: ReturnType<typeof useSelectionBar>;
}

/** The main zone's controls: a bar from `sm` up, a sheet on a phone. */
export function MainZoneControls({
  deckId,
  display,
  groupKeys,
  find,
  selecting,
}: MainZoneControlsProps) {
  return (
    <>
      <div className="@container max-sm:hidden">
        <SortGroupToolbar>
          {find && <FindCardButton {...find} />}
          {selecting && <SelectSeveralButton selecting={selecting} />}
          <FoldAllGroupsButton deckId={deckId} groupKeys={groupKeys} />
        </SortGroupToolbar>
      </div>
      <ToolbarSheet
        isOpen={display.isOpen}
        onClose={display.onClose}
        deckId={deckId}
        groupKeys={groupKeys}
        find={find && { isOn: find.isOn, onPress: find.onClick }}
        select={
          selecting && {
            isOn: selecting.selection.isOn,
            onPress: selecting.toggle,
          }
        }
      />
    </>
  );
}
