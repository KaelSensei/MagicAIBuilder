"use client";
/**
 * What a player does by hand to one card of a build, beside its copies: change its printing, move it
 * to another zone, seat it in the command zone (I-55 3.3).
 *
 * Deck building (ui), loaded with `BuildScreen`. The rules of each press are in `build-moves.ts`.
 *
 * @module builder/builds/BuildLineMenu
 */
import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useNotAsCommanderNames } from "@/hooks/useBanlist";
import { useToastStore } from "@/hooks/useToast";
import { movedLine, seated, slotsOpenTo } from "@/lib/deck/builds/build-moves";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import { BUILD_ZONES } from "@/lib/deck/builds/build-totals";
import type { BuildView } from "@/lib/deck/builds/build-view";
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { isBannedAsCommander } from "@/lib/deck/format-standing";
import type { DeckFormat } from "@/lib/deck/formats";
import { bannedAsCommanderToast } from "@/lib/deck/notice-toasts";
import { BuildPrintingSelector } from "./BuildPrintingSelector";
import type { BuildEdits } from "./use-build-edits";

/** Props of {@link BuildLineMenu}. */
export interface BuildLineMenuProps {
  /** The line's card, with its copies. */
  readonly card: BuildCard;
  /** The card's name in the player's language. */
  readonly name: string;
  readonly format: DeckFormat;
  readonly view: BuildView;
  readonly edits: BuildEdits;
}

/** The "More actions" button of a line, its menu and the printing selector. */
export function BuildLineMenu(props: BuildLineMenuProps) {
  const { card, name, edits } = props;
  const t = useTranslations("builder.builds.line");
  const [isChoosingPrinting, setIsChoosingPrinting] = useState(false);
  // Run once the menu has closed and focus is back on its button: the line may leave with the edit,
  // and `useFocusInPlace` finds the keyboard's place from that button.
  const chosen = useRef<(() => void) | null>(null);
  const choose = (action: () => void) => {
    chosen.current = action;
  };
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 p-0 [@media(pointer:coarse)]:size-11"
            aria-label={t("more", { name })}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            collisionPadding={8}
            className="z-50 min-w-[12rem] rounded-md border border-[var(--line)] bg-[var(--surface)] p-1 shadow-lg"
            onCloseAutoFocus={() => {
              chosen.current?.();
              chosen.current = null;
            }}
          >
            <Item onSelect={() => choose(() => setIsChoosingPrinting(true))}>
              {t("changePrinting")}
            </Item>
            <Moves {...props} choose={choose} />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {isChoosingPrinting && (
        <BuildPrintingSelector
          card={card}
          onChange={(changed) =>
            edits.make({
              kind: "setLine",
              name: card.name,
              zone: card.zone,
              quantity: card.quantity,
              card: changed,
            })
          }
          onClose={() => setIsChoosingPrinting(false)}
        />
      )}
    </>
  );
}

/** Mounted with the open menu only: a closed one works nothing out. */
function Moves({
  card,
  format,
  view,
  edits,
  choose,
}: BuildLineMenuProps & {
  readonly choose: (action: () => void) => void;
}) {
  const t = useTranslations("builder.builds");
  const bannedAsCommander = useNotAsCommanderNames(format);
  const seat = (slot: CommandSlot) => {
    if (
      slot !== "companion" &&
      isBannedAsCommander(format, { name: card.name }, bannedAsCommander)
    ) {
      useToastStore
        .getState()
        .add("warning", bannedAsCommanderToast(card.name, format));
      return;
    }
    edits.make(seated(view, card, slot));
  };
  return (
    <>
      {BUILD_ZONES.filter((zone) => zone !== card.zone).map((zone) => (
        <Item
          key={zone}
          onSelect={() => choose(() => edits.make(movedLine(view, card, zone)))}
        >
          {t("line.moveTo", { zone: t(`zones.${zone}`) })}
        </Item>
      ))}
      {slotsOpenTo(format, view, card).map((slot) => (
        <Item key={slot} onSelect={() => choose(() => seat(slot))}>
          {t(`line.seat.${slot}`)}
        </Item>
      ))}
    </>
  );
}

function Item({
  onSelect,
  children,
}: {
  readonly onSelect: () => void;
  readonly children: ReactNode;
}) {
  return (
    <DropdownMenu.Item
      className={cn(
        TOUCH_MIN_HEIGHT,
        "flex cursor-pointer select-none items-center rounded px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none data-[highlighted]:bg-[var(--surface-hover)]"
      )}
      onSelect={onSelect}
    >
      {children}
    </DropdownMenu.Item>
  );
}
