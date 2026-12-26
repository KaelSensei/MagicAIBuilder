"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import type { SupportedLocale } from "@/i18n/routing";
import {
  TOUCH_BUTTONS_INSIDE,
  TOUCH_MIN_HEIGHT,
  TOUCH_MIN_WIDTH,
} from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Globe } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const LOCALE_MENU_ID = "locale-switcher-menu";

/** The list of languages: each one is a thumb's size on a touch screen. */
const MENU_CLASS = cn(
  "absolute right-0 top-full mt-1 z-50 min-w-[160px] rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-lg py-1",
  TOUCH_BUTTONS_INSIDE
);

/**
 * Checks whether an event target is a DOM node.
 * @param target Event target to inspect.
 * @returns Whether the target is a DOM node.
 */
function isNode(target: EventTarget | null): target is Node {
  return target instanceof Node;
}

/** Locale switcher dropdown — shows current locale and a popover with all supported locales */
export function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const handleSwitch = useCallback(
    (next: SupportedLocale) => {
      router.replace(pathname, { locale: next });
      setOpen(false);
    },
    [router, pathname]
  );

  useEffect(() => {
    if (!open) return;
    const handlePointer = (e: MouseEvent) => {
      if (ref.current && isNode(e.target) && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-1.5 p-2 rounded-lg hover:bg-[var(--surface-hover)] transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-sm",
          TOUCH_MIN_HEIGHT,
          TOUCH_MIN_WIDTH
        )}
        aria-label={t("locale.switchLocale")}
        aria-controls={LOCALE_MENU_ID}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t("locale.switchLocale")}
      >
        <Globe className="w-4 h-4" />
        <span className="uppercase">{locale}</span>
      </button>

      {open && (
        <div
          id={LOCALE_MENU_ID}
          role="menu"
          aria-label={t("locale.switchLocale")}
          className={MENU_CLASS}
        >
          {SUPPORTED_LOCALES.map((loc) => (
            <button
              type="button"
              key={loc}
              onClick={() => handleSwitch(loc)}
              role="menuitemradio"
              aria-checked={loc === locale}
              className={`w-full text-left px-3 py-1.5 text-sm transition-colors ${
                loc === locale
                  ? "text-[var(--accent-text)] font-medium bg-[var(--accent)]/10"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              <span className="uppercase mr-2 text-xs opacity-60">{loc}</span>
              {t(`locale.${loc}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
