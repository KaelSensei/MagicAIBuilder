"use client";
/**
 * The selection bar's Category button, which files the ticked cards under one
 * category (I-37 requirement 5.2).
 *
 * Deck building (ui). A button that opens a list of buttons, and not a
 * drop-down: some browsers act on a closed drop-down at each arrow key, which
 * would file every ticked card on the way to the category wanted. The list
 * opens over the cards, which stay in place. It arrives with
 * `MainSelectionBar`, in a chunk of its own (I-71 slice 7).
 *
 * @module deck/BulkCategoryButton
 */
import { useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import { ACTION_CLASS, CONTROL_CLASS } from "@/components/deck/bulk-bar-control";
import { cn } from "@/components/ui/utils";
import { EDITABLE_CATEGORIES } from "@/lib/deck/editable-categories";
import type { CardCategory } from "@/lib/deck/types";

interface Dismissal {
  /** The box of the button and of its choices: a press outside it closes them. */
  readonly boxRef: RefObject<HTMLElement | null>;
  /** Closes them when the player goes elsewhere; the focus stays there. */
  readonly onLeave: () => void;
  /** Closes them with Escape. */
  readonly onEscape: () => void;
}

/** Closes the choices when a press or the focus lands outside, or with Escape. */
function useDismissal({ boxRef, onLeave, onEscape }: Dismissal): void {
  useEffect(() => {
    const leave = ({ target }: Event) => {
      if (target instanceof Node && !boxRef.current?.contains(target)) onLeave();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
      document.removeEventListener("keydown", escape, true);
    };
  }, [boxRef, onLeave, onEscape]);
}

interface CategoryChoicesProps extends Dismissal {
  readonly onChoose: (category: CardCategory) => void;
}

/** One button per category, in as many columns as fit. */
function CategoryChoices({ onChoose, ...dismissal }: CategoryChoicesProps) {
  const t = useTranslations("builder.categories");
  useDismissal(dismissal);
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1 max-sm:grid-cols-3">
      {EDITABLE_CATEGORIES.map((category) => (
        <button
          key={category}
          type="button"
          onClick={() => onChoose(category)}
          className={cn(
            CONTROL_CLASS,
            "rounded px-2 text-left text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          )}
        >
          {t(category)}
        </button>
      ))}
    </div>
  );
}

interface BulkCategoryButtonProps {
  readonly disabled: boolean;
  readonly onChoose: (category: CardCategory) => void;
}

/** The button and, once pressed, the categories to choose from. */
export function BulkCategoryButton({
  disabled,
  onChoose,
}: BulkCategoryButtonProps) {
  const t = useTranslations("builder.selection");
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const close = useCallback(() => setIsOpen(false), []);
  const closeToButton = useCallback(() => {
    setIsOpen(false);
    buttonRef.current?.focus();
  }, []);

  return (
    <div ref={boxRef}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        className={ACTION_CLASS}
      >
        {t("category")}
      </button>
      {/* Under the bar. On a phone, a sheet at the bottom of the screen: the page's
          own bars leave too little height under this one, and would hide the
          last categories. */}
      <fieldset
        id={panelId}
        aria-label={t("category")}
        hidden={!isOpen}
        className="absolute inset-x-3 top-full z-40 min-w-0 max-h-[50dvh] overflow-y-auto rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:rounded-b-none max-sm:pb-[calc(0.5rem+var(--safe-area-bottom))]"
      >
        {isOpen && (
          <CategoryChoices
            boxRef={boxRef}
            onLeave={close}
            onEscape={closeToButton}
            onChoose={(category) => {
              close();
              onChoose(category);
            }}
          />
        )}
      </fieldset>
    </div>
  );
}
