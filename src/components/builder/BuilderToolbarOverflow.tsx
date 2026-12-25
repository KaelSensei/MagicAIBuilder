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
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { TITLE_ACTION_CLASS } from "@/components/builder/builder-classes";

export interface BuilderToolbarOverflowProps {
  /** The secondary actions; mounted only while the overflow is open. */
  readonly children: ReactNode;
}

/** What a press never closes the overflow from, wherever the page mounts it. */
const DIALOG = "dialog, [role=dialog], [role=alertdialog]";

/**
 * Calls `close` on a press outside the overflow while it is open.
 *
 * "Outside" follows the React tree, not the DOM: the actions open dialogs
 * mounted on the body, which closing the overflow would unmount under the
 * player's finger. A dialog of the page gives the focus back to the action
 * that opened it, so the action stays too.
 *
 * @param open - whether the overflow is open
 * @param close - closes it
 * @returns where the overflow records each press React saw inside it
 */
function useCloseOnPressOutside(
  open: boolean,
  close: () => void
): RefObject<Event | null> {
  const pressInside = useRef<Event | null>(null);
  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (press: PointerEvent) => {
      const inDialog =
        press.target instanceof Element && press.target.closest(DIALOG);
      if (press !== pressInside.current && !inDialog) close();
    };
    document.addEventListener("pointerdown", closeIfOutside);
    return () => document.removeEventListener("pointerdown", closeIfOutside);
  }, [open, close]);
  return pressInside;
}

/**
 * Toggle button plus the panel of secondary actions. Escape inside the panel
 * closes it and returns focus to the toggle; a press outside closes it and
 * leaves the focus to what was pressed. The toggle is 44 px tall on a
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

  const close = useCallback(() => setOpen(false), []);
  const pressInside = useCloseOnPressOutside(open, close);

  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
    triggerRef.current?.focus();
  };

  return (
    <div
      className="relative sm:hidden"
      onPointerDownCapture={(event) => {
        pressInside.current = event.nativeEvent;
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={t("moreActions")}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        className={`min-h-6 ${TITLE_ACTION_CLASS}`}
      >
        <MoreHorizontal className="h-3 w-3" aria-hidden="true" />
      </button>
      {open && (
        // Not a control: it reads the keys of the actions inside the panel, so
        // it has no role of its own, and the panel stays a named region.
        <div role="none" onKeyDown={closeOnEscape}>
          <section
            id={panelId}
            aria-label={t("moreActions")}
            // The actions hide their labels below `sm` (`hidden sm:inline`);
            // in this panel each shows its label beside its icon.
            className="[&_span.hidden]:inline absolute top-full right-0 z-40 mt-2 flex flex-col items-stretch gap-1 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-2 shadow-[var(--lumen-shadow-md)]"
          >
            {children}
          </section>
        </div>
      )}
    </div>
  );
}
