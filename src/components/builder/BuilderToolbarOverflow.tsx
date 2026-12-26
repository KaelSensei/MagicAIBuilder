"use client";

/**
 * The builder toolbar's "More actions" overflow, shown from `md` to `lg`,
 * where the actions on one row left the deck no name. A phone has the More
 * sheet of its own toolbar in its place (`BuilderPhoneControls`, I-37).
 *
 * The bar keeps the deck name and at most three actions (I-117 requirement
 * 3.2); the others render inside this disclosure (owner decision 2026-12-21:
 * moved, not removed). It is a disclosure of plain buttons rather than an ARIA menu,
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
  type SyntheticEvent,
} from "react";
import { MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { TITLE_ACTION_CLASS } from "@/components/builder/builder-classes";

export interface BuilderToolbarOverflowProps {
  /** The secondary actions; mounted only while the overflow is open. */
  readonly children: ReactNode;
}

/**
 * What a press or the focus never closes the overflow from, wherever the page
 * mounts it: a dialog, and the edges Radix sets around it to keep the focus in.
 */
const DIALOG =
  "dialog, [role=dialog], [role=alertdialog], [data-radix-focus-guard]";

/**
 * Calls `close` while the overflow is open, on a press outside it or when the
 * focus goes elsewhere on the page, to a field the open actions would cover.
 *
 * "Outside" follows the React tree, not the DOM: the actions open dialogs
 * mounted on the body, which closing the overflow would unmount under the
 * player's finger. A dialog of the page gives the focus back to the action
 * that opened it, so the action stays too.
 *
 * @param open - whether the overflow is open
 * @param close - closes it
 * @returns where the overflow records each press and focus React saw inside it
 */
function useCloseWhenLeft(
  open: boolean,
  close: () => void
): RefObject<Event | null> {
  const eventInside = useRef<Event | null>(null);
  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (event: Event) => {
      const inDialog =
        event.target instanceof Element && event.target.closest(DIALOG);
      if (event !== eventInside.current && !inDialog) close();
    };
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("focusin", closeIfOutside);
    return () => {
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("focusin", closeIfOutside);
    };
  }, [open, close]);
  return eventInside;
}

/**
 * Toggle button plus the panel of secondary actions. Escape inside the panel
 * closes it and returns focus to the toggle; a press outside, or the focus going
 * elsewhere on the page, closes it and leaves the focus there. The toggle is 44 px tall on a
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
  const eventInside = useCloseWhenLeft(open, close);
  const recordInside = (event: SyntheticEvent) => {
    eventInside.current = event.nativeEvent;
  };

  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
    triggerRef.current?.focus();
  };

  return (
    <div
      className="relative max-md:hidden lg:hidden"
      onPointerDownCapture={recordInside}
      onFocusCapture={recordInside}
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
