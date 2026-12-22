"use client";
/**
 * One optional tool of the My Decks toolbar (the card filter, the folder
 * manager, the comparison): a quiet button in the toolbar's row, and a panel
 * that opens under the row.
 *
 * Deck building (ui). The library page is for finding a deck, so the tools
 * that a visit rarely needs stay one press away instead of standing between
 * the player and the first deck.
 *
 * @module deck/LibraryTool
 */
import { useId, useState, type ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/utils";

interface LibraryToolProps {
  /** The button's translated label. */
  readonly label: string;
  readonly icon: LucideIcon;
  /** How many filters the tool holds; shown beside the label when above 0. */
  readonly activeCount?: number;
  readonly children: ReactNode;
}

/**
 * The tool's button and its panel, as two siblings. Render it inside a
 * `flex flex-wrap` row: the panel takes a full line of its own under every
 * button (`order-last basis-full`), so opening a tool never moves its button.
 *
 * The panel stays mounted while closed, so closing it keeps what the player
 * typed or compared; `hidden` takes it out of the tab order and away from
 * assistive technology.
 */
export function LibraryTool({
  label,
  icon: Icon,
  activeCount = 0,
  children,
}: LibraryToolProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-8 [@media(pointer:coarse)]:h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] aria-expanded:bg-[var(--surface-hover)] aria-expanded:text-[var(--text-primary)]"
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
        {activeCount > 0 && (
          <span className="rounded bg-[var(--accent)] px-1.5 text-xs font-medium text-[var(--on-accent)] tabular-nums">
            {activeCount}
          </span>
        )}
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="order-last basis-full rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4"
      >
        {children}
      </div>
    </>
  );
}
