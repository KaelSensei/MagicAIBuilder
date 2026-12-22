"use client";
/**
 * The History panel's "Changes since the last playtest" (I-82): a disclosure
 * button, closed at first, and the lazy entry to what it opens.
 *
 * Deck building (ui). `SnapshotsPanel` renders this slot; `PlaytestChanges`,
 * its comparison and its requests arrive in a chunk of their own on the first
 * opening, so the builder's first load holds the button only
 * (`perf-budgets.json`, I-71 slice 7).
 *
 * @module deck/PlaytestChangesSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { focusRingClassName } from "@/components/ui/focus";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { PlaytestChanges, PlaytestChangesProps } from "./PlaytestChanges";

/** The section's code, in a chunk of its own. */
export const playtestChangesCode = onDemandPart("PlaytestChanges", () =>
  import("./PlaytestChanges").then((module) => module.PlaytestChanges)
);

interface PlaytestChangesSlotProps extends PlaytestChangesProps {
  /** The code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof PlaytestChanges>;
}

/**
 * The section's button and, once open, its content. The button keeps its name
 * and `aria-expanded` carries the state (WAI-ARIA APG,
 * https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read 2026-11-12); it
 * is 44 px high for a finger (I-117 requirement 6.1). The panel clips what
 * leaves it, so the focus outline is drawn inside the button.
 */
export function PlaytestChangesSlot({
  code = playtestChangesCode,
  ...props
}: PlaytestChangesSlotProps) {
  const t = useTranslations("deck.playtestChanges");
  const [isOpen, setIsOpen] = useState(false);
  const Chevron = isOpen ? ChevronUp : ChevronDown;
  return (
    <div className="border-t border-[var(--line)]">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          focusRingClassName,
          "flex w-full items-center justify-between gap-2 px-3 py-2 outline-offset-[-2px] text-left text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
        )}
      >
        {t("title")}
        <Chevron className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="px-3 pt-1 pb-3">
          <OpenedChanges code={code} {...props} />
        </div>
      )}
    </div>
  );
}

/** `PlaytestChanges` once its code is there; until then, its own loading sentence. */
function OpenedChanges({
  code,
  ...props
}: PlaytestChangesProps & {
  readonly code: OnDemandPart<typeof PlaytestChanges>;
}) {
  const t = useTranslations("deck.playtestChanges");
  const changes = useOnDemandPart(code, true);
  if (changes.status === "ready") {
    const Changes = changes.value;
    return <Changes {...props} />;
  }
  if (changes.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {t("loading")}
    </output>
  );
}
