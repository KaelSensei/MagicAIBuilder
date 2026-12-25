"use client";
/**
 * "Find on-theme alternatives" on an off-theme card of the Theme panel: a
 * disclosure, closed at first, and the lazy entry to what it opens.
 *
 * Deck analysis (ui), I-102 slice 4. The query, the search and the list arrive
 * in a chunk of their own on the first opening, so the builder's first load
 * holds the button only (`perf-budgets.json`, I-71 slice 7).
 *
 * @module components/deck/ThemeAlternativesSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type {
  ThemeAlternatives,
  ThemeAlternativesProps,
} from "./ThemeAlternatives";

/** The alternatives' code, in a chunk of its own. */
const themeAlternativesCode = onDemandPart("ThemeAlternatives", () =>
  import("./ThemeAlternatives").then((module) => module.ThemeAlternatives)
);

interface ThemeAlternativesSlotProps extends ThemeAlternativesProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof ThemeAlternatives>;
}

/**
 * The button that opens and closes the alternatives (WAI-ARIA APG,
 * https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read 2026-11-12), 44 px
 * high for a finger (I-117 requirement 6.1), and the alternatives while open.
 */
export function ThemeAlternativesSlot({
  code = themeAlternativesCode,
  ...props
}: ThemeAlternativesSlotProps) {
  const t = useTranslations("builder.theme.alternatives");
  const [isOpen, setIsOpen] = useState(false);
  const Chevron = isOpen ? ChevronUp : ChevronDown;
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={t("openFor", { name: props.cardName })}
        className="inline-flex min-h-6 items-center gap-1 text-xs font-medium text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        {t("open")}
        <Chevron className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
      {isOpen ? <OpenedAlternatives code={code} {...props} /> : null}
    </>
  );
}

/** The alternatives once their code is there; until then, a loading line. */
function OpenedAlternatives({
  code,
  ...props
}: Required<ThemeAlternativesSlotProps>) {
  const t = useTranslations("common.onDemand");
  const part = useOnDemandPart(code, true);
  if (part.status === "ready") {
    const Alternatives = part.value;
    return <Alternatives {...props} />;
  }
  if (part.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {t("loading")}
    </output>
  );
}
