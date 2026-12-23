"use client";
/**
 * The bar that acts on the ticked cards of a zone of the deck editor: select
 * all, move, delete, and leave the selection where it can be left.
 *
 * Deck building (ui), over the Sideboard, Considering and the main deck. Its
 * controls are 24 px high for a mouse and 44 px on a coarse pointer (I-117
 * requirement 6.1).
 *
 * @module deck/BulkSelectBar
 */
import { useRef, type ComponentProps, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Trash2, CheckSquare, Square } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { DeckZone } from "@/lib/deck/types";

/** A zone the ticked cards can go to, and the words of its button. */
export interface MoveTarget {
  readonly zone: DeckZone;
  /** Holds the button's arrow: "→ Sideboard". */
  readonly label: string;
}

/** The height every control of the bar shares. */
const CONTROL_CLASS =
  "flex min-h-6 shrink-0 items-center text-xs transition-colors disabled:pointer-events-none disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";

const DONE_CLASS = cn(
  CONTROL_CLASS,
  "ml-auto justify-center rounded px-2 font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] [@media(pointer:coarse)]:min-w-11"
);

interface BulkSelectBarProps {
  /** The copies ticked, as the zone's tab counts them. */
  readonly selectedCount: number;
  /** The copies "Select all" ticks. */
  readonly totalCount: number;
  readonly moveTargets: readonly MoveTarget[];
  readonly onSelectAll: () => void;
  readonly onDeselectAll: () => void;
  readonly onBulkMove: (zone: DeckZone) => void;
  readonly onBulkDelete: () => void;
  /** Leaves the selection, where the player entered one; no button without it. */
  readonly onDone?: () => void;
  /** The "Select all" button, for a caller that moves the focus to the bar. */
  readonly selectAllRef?: RefObject<HTMLButtonElement | null>;
}

interface SelectAllButtonProps
  extends Pick<ComponentProps<"button">, "ref" | "onClick"> {
  readonly allSelected: boolean;
}

/** Ticks every card, or unticks them once they all are. */
function SelectAllButton({
  allSelected,
  ...button
}: Readonly<SelectAllButtonProps>) {
  const t = useTranslations("deck");
  const label = allSelected ? t("bulk.deselectAll") : t("bulk.selectAll");
  return (
    <button
      {...button}
      type="button"
      aria-label={label}
      className={cn(
        CONTROL_CLASS,
        "gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      )}
    >
      {allSelected ? (
        <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" />
      ) : (
        <Square className="w-3.5 h-3.5" />
      )}
      {label}
    </button>
  );
}

/** The bar; the zone holds the selection and carries the actions out. */
export function BulkSelectBar({
  selectedCount,
  totalCount,
  moveTargets,
  onSelectAll,
  onDeselectAll,
  onBulkMove,
  onBulkDelete,
  onDone,
  selectAllRef,
}: BulkSelectBarProps) {
  const t = useTranslations("deck");
  const tSelection = useTranslations("builder.selection");
  const ownSelectAllRef = useRef<HTMLButtonElement>(null);
  const firstControlRef = selectAllRef ?? ownSelectAllRef;
  const allSelected = selectedCount === totalCount && totalCount > 0;
  // Where the player entered a selection, the actions keep their place while no
  // card is ticked: the cards under the bar must not move at the first press.
  const showsActions = selectedCount > 0 || onDone !== undefined;
  // An action empties the selection, and its button can no longer hold the focus.
  const act = (action: () => void) => () => {
    action();
    firstControlRef.current?.focus();
  };

  return (
    <section
      aria-label={tSelection("label")}
      className="flex items-center gap-x-2 gap-y-1 px-3 py-2 bg-[var(--surface)] border-b border-[var(--line)] flex-wrap"
    >
      <SelectAllButton
        ref={firstControlRef}
        allSelected={allSelected}
        onClick={allSelected ? onDeselectAll : onSelectAll}
      />

      <output className="text-xs font-medium text-[var(--accent-text)]">
        {selectedCount > 0 && t("bulk.selectedCount", { count: selectedCount })}
      </output>
      {onDone && (
        <button type="button" onClick={onDone} className={DONE_CLASS}>
          {tSelection("done")}
        </button>
      )}

      {showsActions && (
        <div
          className={cn("flex flex-wrap gap-x-2 gap-y-1", onDone && "basis-full")}
        >
          {moveTargets.map(({ zone, label }) => (
            <button
              type="button"
              key={zone}
              disabled={selectedCount === 0}
              onClick={act(() => onBulkMove(zone))}
              className={cn(
                CONTROL_CLASS,
                "gap-1 rounded border border-[var(--accent)]/50 px-2 py-1 text-[var(--accent-text)] hover:bg-[var(--accent)]/10"
              )}
            >
              {label}
            </button>
          ))}

          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={act(onBulkDelete)}
            className={cn(
              CONTROL_CLASS,
              "gap-1 rounded border border-red-500/40 px-2 py-1 text-red-400 hover:bg-red-500/10"
            )}
          >
            <Trash2 className="w-3 h-3" />
            {t("bulk.delete")}
          </button>
        </div>
      )}
    </section>
  );
}
