"use client";
/**
 * The card packages panel of the Stats: its title, which opens it.
 *
 * Deck building (ui). What it holds loads once the player opens it, so it stays
 * out of the builder's first load (I-71 slice 7, `perf-budgets.json`).
 *
 * @module deck/CardPackagesPanel
 */
import { useState } from "react";
import { ChevronDown, ChevronUp, PackageOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { OnDemandView } from "@/components/deck/OnDemandView";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { CardPackagesContentProps } from "./CardPackagesContent";

/** The panel's content, in a chunk of its own. */
export const cardPackagesCode = onDemandPart("CardPackagesContent", () =>
  import("./CardPackagesContent").then((module) => module.CardPackagesContent)
);

/** The panel, folded until the player opens it. */
export function CardPackagesPanel(content: CardPackagesContentProps) {
  const t = useTranslations("deck.cardPackages");
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)]">
      <h2>
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="flex w-full items-center justify-between gap-3 p-4 text-left"
          aria-expanded={expanded}
        >
          <span className="flex items-center gap-2 text-xs font-medium">
            <PackageOpen className="h-4 w-4 text-[var(--accent-text)]" />{" "}
            {t("title")}
          </span>
          <Chevron className="h-4 w-4" />
        </button>
      </h2>
      {expanded && <OnDemandView code={cardPackagesCode} view={content} />}
    </section>
  );
}
