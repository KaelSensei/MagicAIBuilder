"use client";
/**
 * The meta panel of the builder page: what the wider meta plays for the deck's
 * commander. This module holds what shows while the panel is closed, its
 * header, and the lazy entry to what opens under it (`MetaPanelContent`),
 * which stays out of the builder's first load (`perf-budgets.json`, I-71
 * slice 7) and arrives once the page is idle, or at the first press.
 *
 * Meta-insights context, `ui/`. It owns whether the panel is open.
 *
 * @module meta-insights/ui/MetaPanel
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import type { MetaPanelContent, MetaPanelDeck } from "./MetaPanelContent";
import { MetaPanelHeader } from "./MetaPanelHeader";

/** The content's code, in a chunk of its own. */
export const metaPanelContentCode = onDemandPart("MetaPanelContent", () =>
  import("./MetaPanelContent").then((module) => module.MetaPanelContent)
);

/** The deck the panel describes and how it is placed. */
export interface MetaPanelProps extends MetaPanelDeck {
  readonly className?: string;
  /** The content's code: its own chunk, unless a test passes code it controls. */
  readonly code?: OnDemandPart<typeof MetaPanelContent>;
}

/** The collapsible panel, closed at first. */
export function MetaPanel({
  className,
  code = metaPanelContentCode,
  ...deck
}: MetaPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  useWarmUpWhenIdle(code);
  const content = useOnDemandPart(code, expanded);
  const headerButton = useRef<HTMLButtonElement>(null);
  const toggle = () => setExpanded((open) => !open);
  const retry = () => {
    // Try again leaves with the failure it answers, so focus goes to the panel's own button.
    headerButton.current?.focus();
    void code.load();
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden",
        className
      )}
    >
      <MetaPanelHeader
        expanded={expanded}
        isFetching={isFetching}
        onToggle={toggle}
        buttonRef={headerButton}
      />
      {content.status === "ready" ? (
        <content.value
          {...deck}
          expanded={expanded}
          onFetchingChange={setIsFetching}
        />
      ) : (
        expanded && (
          // One least height for the wait and the failure, so the panels below hardly move.
          <div className="min-h-24 px-3 pb-3">
            {content.status === "failed" ? (
              <OnDemandFailure onRetry={retry} />
            ) : (
              <LoadingLine />
            )}
          </div>
        )
      )}
    </div>
  );
}

/** Says that the content is on its way. */
function LoadingLine() {
  const t = useTranslations("common.onDemand");
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {t("loading")}
    </output>
  );
}
