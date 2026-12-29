"use client";
/**
 * The builder's quick add: the title bar's button, the phone toolbar's and
 * Ctrl/Cmd+K open one palette, and the existing card search runs the planned
 * query.
 *
 * Card catalog, quick add (I-37), and the builder's command palette (slice 22):
 * both live in one dialog, on one key. The page holds whether it is open. The
 * search panel's tabs, filters and grid are not this component. The query
 * keeps the open deck's colour identity (CR 903.5c) through `planQuickAddQuery`.
 *
 * @module search/QuickAddPaletteHost
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { TITLE_ACTION_CLASS } from "@/components/builder/builder-classes";
import { cn } from "@/components/ui/utils";
import { Plus } from "lucide-react";
import { useCardSearch } from "@/hooks/useCardSearch";
import type { DeckZone } from "@/lib/deck/types";
import {
  planQuickAddQuery,
  type QuickAddReading,
  type QuickAddScope,
} from "@/lib/search/quick-add-query";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { QuickAddPaletteSlot } from "@/components/search/QuickAddPaletteSlot";
import type { BuilderCommandContext } from "@/components/search/useBuilderCommands";
import type { QuickAddPhase } from "@/components/search/QuickAddPhaseMessage";

/** The title bar's button that opens quick add; a phone has it in its toolbar. */
export function QuickAddButton({ onPress }: { readonly onPress: () => void }) {
  const t = useTranslations("search.quickAdd");
  return (
    <button
      type="button"
      onClick={onPress}
      className={cn(TITLE_ACTION_CLASS, "max-md:hidden")}
      aria-label={t("open")}
      aria-keyshortcuts="Control+K Meta+K"
    >
      <Plus className="h-3 w-3" aria-hidden />
      <span className="hidden sm:inline">{t("open")}</span>
    </button>
  );
}

interface QuickAddPaletteHostProps {
  readonly open: boolean;
  readonly onOpenChange: Dispatch<SetStateAction<boolean>>;
  readonly scope: QuickAddScope;
  /** Adds the card; false when the deck refused it, which the caller tells the player. */
  readonly onAdd: (card: ScryfallCard, zone: DeckZone) => Promise<boolean>;
  /** The zone whose tab is open, which Enter adds to; the main deck by default. */
  readonly zone?: DeckZone;
  /** The page's part of the builder's commands; left out, none is listed. */
  readonly builder?: BuilderCommandContext;
  /** The line after an add; "Added … to Main" and the like by default. */
  readonly addedNotice?: (name: string, zone: DeckZone) => string;
}

/**
 * The palette, and the shortcut that opens and closes it.
 *
 * @param props - Whether it is open, the open deck's search scope, its zone on screen, its add action
 *   and the page's part of the commands
 * @returns The palette while it is open
 */
export function QuickAddPaletteHost({
  open,
  onOpenChange,
  scope,
  onAdd,
  zone,
  builder,
  addedNotice,
}: QuickAddPaletteHostProps) {
  const [text, setText] = useState("");
  const [reading, setReading] = useState<QuickAddReading>("name");
  useQuickAddShortcut(onOpenChange);

  const plan = planQuickAddQuery({ text, reading, scope });
  const search = useCardSearch(plan.kind === "idle" ? "" : plan.query);
  const cards = search.data?.data ?? [];

  return (
    <QuickAddPaletteSlot
      open={open}
      onOpenChange={onOpenChange}
      text={text}
      onTextChange={setText}
      reading={reading}
      onReadingChange={setReading}
      scope={scope}
      cards={cards}
      phase={quickAddPhase({
        idle: plan.kind === "idle",
        isLoading: search.isLoading,
        isError: search.isError,
        count: cards.length,
      })}
      onAdd={onAdd}
      zone={zone}
      builder={builder}
      addedNotice={addedNotice}
    />
  );
}

/**
 * Ctrl+K, or Cmd+K on macOS, opens and closes quick add from anywhere in the builder.
 * The browser's address-bar binding of the same chord is cancelled.
 *
 * @param setOpen - The palette's open state
 */
function useQuickAddShortcut(setOpen: Dispatch<SetStateAction<boolean>>): void {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.isComposing || event.altKey || event.shiftKey) return;
      const mac = navigator.userAgent.toUpperCase().includes("MAC");
      const modifier = mac ? event.metaKey : event.ctrlKey;
      if (!modifier || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setOpen((current) => !current);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}

/**
 * Which line the palette shows for this search.
 *
 * @param state - Whether the line is too short, and what the search is doing
 * @returns The phase
 */
function quickAddPhase(state: {
  readonly idle: boolean;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly count: number;
}): QuickAddPhase {
  if (state.idle) return "idle";
  if (state.isLoading) return "loading";
  if (state.isError) return "error";
  if (state.count === 0) return "empty";
  return "results";
}
