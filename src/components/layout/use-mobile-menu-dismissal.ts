"use client";

/**
 * How the header's mobile menu behaves while it is open (I-117 requirement
 * 2.2): Tab and Shift+Tab cycle between its toggle and its controls, Escape
 * closes it and gives focus back to the toggle, and a tap outside both closes
 * it.
 *
 * Shell (`components/layout`).
 *
 * @module layout/use-mobile-menu-dismissal
 */

import { type RefObject, useEffect } from "react";

const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

interface MobileMenuDismissal {
  readonly open: boolean;
  readonly toggleRef: RefObject<HTMLButtonElement | null>;
  readonly menuRef: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}

/** The toggle, then every control of the menu, in Tab order. */
function focusCycle(
  toggle: HTMLElement | null,
  menu: HTMLElement | null
): readonly HTMLElement[] {
  const controls = menu
    ? Array.from(menu.querySelectorAll<HTMLElement>(FOCUSABLE))
    : [];
  return toggle ? [toggle, ...controls] : controls;
}

/** The control Tab (or Shift+Tab) moves to, wrapping at either end. */
function nextInCycle(
  cycle: readonly HTMLElement[],
  current: Element | null,
  backwards: boolean
): HTMLElement | undefined {
  const elements: readonly (Element | null)[] = cycle;
  const index = elements.indexOf(current);
  if (index === -1) return backwards ? cycle.at(-1) : cycle[0];
  const step = backwards ? -1 : 1;
  return cycle[(index + step + cycle.length) % cycle.length];
}

/**
 * Wires the open menu's keyboard and outside-tap behaviour to the document,
 * and removes it once the menu closes.
 *
 * @param dismissal - whether the menu is open, its toggle and panel, and how to close it
 */
export function useMobileMenuDismissal({
  open,
  toggleRef,
  menuRef,
  onClose,
}: MobileMenuDismissal): void {
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const cycle = focusCycle(toggleRef.current, menuRef.current);
      const next = nextInCycle(cycle, document.activeElement, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      next.focus();
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (toggleRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, toggleRef, menuRef, onClose]);
}
