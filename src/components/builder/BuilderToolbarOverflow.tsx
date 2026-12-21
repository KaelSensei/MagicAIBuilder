"use client";

/**
 * The builder toolbar's "More actions" overflow, shown below `sm` only.
 *
 * At 360 px the toolbar keeps the deck name and at most three actions
 * (I-117 requirement 3.2); the others render inside this disclosure, so a
 * phone keeps every editing tool (owner decision 2026-12-21: moved, not
 * removed). It is a disclosure of plain buttons rather than an ARIA menu,
 * because its children are whole controls (dialogs, toggles) and not menu
 * items (WAI-ARIA APG disclosure pattern,
 * https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read 2026-12-21).
 */

import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

export interface BuilderToolbarOverflowProps {
  /** The secondary actions; mounted only while the overflow is open. */
  readonly children: ReactNode;
}

/**
 * Toggle button plus the panel of secondary actions. Escape inside the panel
 * closes it and returns focus to the toggle. The toggle is 44 px tall on a
 * coarse pointer (owner decision 2026-12-21; WCAG 2.2 SC 2.5.5,
 * https://www.w3.org/TR/WCAG22/#target-size-enhanced, read 2026-12-21).
 */
export function BuilderToolbarOverflow({
  children,
}: BuilderToolbarOverflowProps) {
  const t = useTranslations("builder.actionLabels");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="relative sm:hidden">
      <button
        ref={triggerRef}
        type="button"
        aria-label={t("moreActions")}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className="flex min-h-6 items-center justify-center rounded-full border border-[var(--border)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] transition-all hover:border-[var(--accent)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
      >
        <MoreHorizontal className="h-3 w-3" aria-hidden="true" />
      </button>
      {open && (
        <section
          id={panelId}
          aria-label={t("moreActions")}
          onKeyDown={closeOnEscape}
          // The actions hide their labels below `sm` (`hidden sm:inline`);
          // in this panel each shows its label beside its icon.
          className="[&_span.hidden]:inline absolute top-full right-0 z-40 mt-2 flex flex-col items-stretch gap-1 rounded-[var(--lumen-radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--lumen-shadow-md)]"
        >
          {children}
        </section>
      )}
    </div>
  );
}
