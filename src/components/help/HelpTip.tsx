"use client";
/**
 * The info button beside a figure or a term, and the panel it opens (I-64
 * requirements 4.1 and 4.2).
 *
 * Site context, ui, in the builder's first load, so it holds the button only:
 * the panel, its closing and the definitions of the page's language arrive once
 * the page is idle, or on the first press (`perf-budgets.json`). A press then
 * asks the network for nothing.
 *
 * A figure of the site takes `StatTip`, which names a registered statistic.
 *
 * @module components/help/HelpTip
 */
import { useCallback, useId, useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import { hasLocale, useLocale } from "next-intl";
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { StatDefinitions } from "@/lib/help/stat-definitions";
import type { TipStatId } from "@/lib/help/stat-registry";
import type { HelpTipPanel } from "./HelpTipPanel";

/** What a first press needs: the panel and one language's definitions. */
export interface HelpTipCode {
  readonly HelpTipPanel: typeof HelpTipPanel;
  readonly definitions: StatDefinitions;
}

/** The panel and the definitions of one language, each in a chunk of its own. */
function helpTipCodeWith(
  importDefinitions: () => Promise<{ readonly default: StatDefinitions }>
): OnDemandPart<HelpTipCode> {
  return onDemandPart("HelpTipPanel", async () => {
    const [{ HelpTipPanel }, { default: definitions }] = await Promise.all([
      import("./HelpTipPanel"),
      importDefinitions(),
    ]);
    return { HelpTipPanel, definitions };
  });
}

/** One entry per served language, shared by every info button of the page. */
export const HELP_TIP_CODE: Readonly<
  Record<SupportedLocale, OnDemandPart<HelpTipCode>>
> = {
  en: helpTipCodeWith(() => import("@/content/help-tips/en.json")),
  fr: helpTipCodeWith(() => import("@/content/help-tips/fr.json")),
};

/**
 * 24 px, in a line of 16 px whose height it leaves alone, and 44 px for a
 * finger (I-117 requirement 6.1).
 */
const BUTTON_CLASS =
  "-my-1 flex size-6 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--accent-text)] [@media(pointer:coarse)]:my-0 [@media(pointer:coarse)]:size-11";

interface HelpTipProps {
  /** The button's name, which says what it explains. */
  readonly label: string;
  /** What the panel says: a registered statistic's definition, or a sentence. */
  readonly explains: { readonly stat: TipStatId } | { readonly text: string };
  /** Classes of the box around the button. */
  readonly className?: string;
  /** The button's own look, in place of the default one. */
  readonly buttonClassName?: string;
  /** The code: the page's language, unless a test passes code it controls. */
  readonly code?: OnDemandPart<HelpTipCode>;
}

/**
 * The button and, while it is open, its panel. It opens on a press (click,
 * Enter or Space), never on hover (WCAG 2.2 SC 1.4.13).
 */
export function HelpTip({
  label,
  explains,
  className,
  buttonClassName = BUTTON_CLASS,
  code: givenCode,
}: HelpTipProps) {
  const locale = useLocale();
  const code =
    givenCode ??
    HELP_TIP_CODE[hasLocale(SUPPORTED_LOCALES, locale) ? locale : "en"];
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const loaded = useOnDemandPart(code, isOpen);
  useWarmUpWhenIdle(code);

  return (
    <div className={cn("shrink-0", className)}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => setIsOpen((open) => !open)}
        className={buttonClassName}
      >
        <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {isOpen && loaded.status === "ready" && (
        <loaded.value.HelpTipPanel
          id={panelId}
          button={button}
          onClose={close}
          explains={
            "stat" in explains
              ? loaded.value.definitions[explains.stat]
              : explains.text
          }
        />
      )}
      {isOpen && (
        <OnDemandLoadStatus
          status={loaded.status}
          className="fixed inset-x-4 bottom-4 z-50 rounded-md border border-[var(--line)] bg-[var(--surface)] p-3"
        />
      )}
    </div>
  );
}
