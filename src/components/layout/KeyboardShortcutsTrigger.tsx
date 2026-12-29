"use client";
/**
 * The button that opens the keyboard shortcut list, in the footer and in the
 * builder's title bar. The list itself loads on demand
 * (`KeyboardShortcutsModalSlot`), so the button is in a module of its own.
 *
 * @module layout/KeyboardShortcutsTrigger
 */
import { Keyboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import { useUIStore } from "@/lib/ui/store";

interface KeyboardShortcutsTriggerProps {
  /** Classes merged over the footer-link look, such as a toolbar button's. */
  readonly className?: string;
  /** Classes for the visible label, such as `hidden sm:inline` in a narrow toolbar. */
  readonly labelClassName?: string;
}

/**
 * A small ⌨ button that opens the shortcut list. It keeps the list, and its
 * single-key switch, reachable once `?` is turned off.
 */
export function KeyboardShortcutsTrigger({
  className,
  labelClassName,
}: KeyboardShortcutsTriggerProps = {}) {
  const t = useTranslations("common");
  const setShowKeyboardModal = useUIStore((s) => s.setShowKeyboardModal);
  return (
    <button
      type="button"
      onClick={() => setShowKeyboardModal(true)}
      aria-label={t("shortcuts.triggerLabel")}
      className={cn(
        "flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors",
        className
      )}
    >
      <Keyboard className="w-3.5 h-3.5" />
      <span className={labelClassName}>{t("shortcuts.triggerLabel")}</span>
    </button>
  );
}
