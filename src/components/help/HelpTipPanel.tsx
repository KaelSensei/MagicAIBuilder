"use client";
/**
 * What an info button opens: a sentence, or a statistic's definition with whose
 * definition it is and one link (I-64 requirement 4.2).
 *
 * Site context, ui, loaded by `HelpTip` once the page is idle. It opens as a
 * popover: over the page, so that nothing moves and no scrolling column cuts
 * it, while it stays after its button for the keyboard and a screen reader. A
 * browser without popovers draws it at the same fixed place.
 *
 * @module components/help/HelpTipPanel
 */
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import type { StatDefinition } from "@/lib/help/stat-definitions";
import { isOutOfView, placeHelpTip } from "./place-help-tip";

interface HelpTipPanelProps {
  readonly id: string;
  /** The button that opened it; the panel follows it in the same box. */
  readonly button: RefObject<HTMLButtonElement | null>;
  readonly explains: string | StatDefinition;
  /** Closes the panel; the same function across renders. */
  readonly onClose: () => void;
}

/** The panel, beside its button until it is closed. */
export function HelpTipPanel({
  id,
  button,
  explains,
  onClose,
}: HelpTipPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  const nameId = useId();
  useBesideButton(panel, button, onClose);
  useDismissal(panel, button, onClose);
  const isSentence = typeof explains === "string";

  return (
    <div
      ref={panel}
      id={id}
      popover="manual"
      role="note"
      aria-labelledby={isSentence ? undefined : nameId}
      // Off: inside a live region, opening it would read the whole region out again.
      aria-live="off"
      className="fixed inset-auto z-50 m-0 max-h-[calc(100dvh-1rem)] w-72 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-md border border-[var(--line)] bg-[var(--surface)] p-3 text-left text-xs leading-5 font-normal text-[var(--text-secondary)] shadow-xl"
    >
      {isSentence ? (
        explains
      ) : (
        <Definition nameId={nameId} definition={explains} />
      )}
    </div>
  );
}

/** The name, whose definition it is, the definition, and the link in a new tab: the deck stays open. */
function Definition({
  nameId,
  definition: { name, basis, definition, link },
}: {
  readonly nameId: string;
  readonly definition: StatDefinition;
}) {
  const t = useTranslations("deck.ruleWhy");
  return (
    <>
      <p id={nameId} className="text-sm font-medium text-[var(--text-primary)]">
        {name}
      </p>
      <p>{basis}</p>
      <p className="mt-1 text-[var(--text-primary)]">{definition}</p>
      <Link
        href={link.path}
        target="_blank"
        prefetch={false}
        className={`mt-1 inline-flex min-h-6 items-center underline underline-offset-2 hover:text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
      >
        <span>
          {link.words} <span className="sr-only">{t("opensInNewTab")}</span>
        </span>
      </Link>
    </>
  );
}

type ElementRef<Element> = RefObject<Element | null>;

/** Shows the panel beside its button, follows it, and closes once it has scrolled away. */
function useBesideButton(
  panelRef: ElementRef<HTMLElement>,
  buttonRef: ElementRef<HTMLElement>,
  onClose: () => void
): void {
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const button = buttonRef.current;
    if (panel === null || button === null) return;
    const place = () => {
      const view = {
        width: document.documentElement.clientWidth,
        height: window.innerHeight,
      };
      const anchor = button.getBoundingClientRect();
      if (isOutOfView(anchor, view)) {
        onClose();
        return;
      }
      const size = { width: panel.offsetWidth, height: panel.offsetHeight };
      const { left, top } = placeHelpTip(anchor, size, view);
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    // Hidden, a popover has no size: it is shown before it is measured.
    const isPopover = "showPopover" in panel;
    if (isPopover) panel.showPopover();
    place();
    // Capture: the page's columns scroll on their own, and scroll events do not bubble.
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
      if (isPopover) panel.hidePopover();
    };
  }, [panelRef, buttonRef, onClose]);
}

/**
 * Closes the panel on Escape, on a press outside and when the keyboard leaves
 * it. The focus goes back to the button, unless the player has already put it
 * on another control.
 */
function useDismissal(
  panelRef: ElementRef<HTMLElement>,
  buttonRef: ElementRef<HTMLElement>,
  onClose: () => void
): void {
  useEffect(() => {
    const button = buttonRef.current;
    const box = button?.parentElement;
    if (!button || !box) return;
    const isInside = (target: EventTarget | null) =>
      target instanceof Node && box.contains(target);
    const closeAndFocus = () => {
      const focused = document.activeElement;
      if (focused === document.body || panelRef.current?.contains(focused)) {
        button.focus({ preventScroll: true });
      }
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // A dialog around the button listens on the document: this press is not for it.
      event.stopPropagation();
      closeAndFocus();
    };
    // On release, so that a finger scrolling the page does not close it.
    const onPointerUp = (event: PointerEvent) => {
      if (!isInside(event.target)) closeAndFocus();
    };
    const onFocusOut = ({ relatedTarget }: FocusEvent) => {
      if (relatedTarget !== null && !isInside(relatedTarget)) onClose();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    document.addEventListener("pointerup", onPointerUp);
    box.addEventListener("focusout", onFocusOut);
    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      document.removeEventListener("pointerup", onPointerUp);
      box.removeEventListener("focusout", onFocusOut);
    };
  }, [panelRef, buttonRef, onClose]);
}
