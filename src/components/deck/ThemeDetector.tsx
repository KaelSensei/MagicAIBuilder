"use client";
/**
 * The archetypes the deck's cards suggest, each with a bar for how strongly.
 *
 * Deck building context, UI. The badges share one neutral look: an archetype
 * has no colour in Magic, and the name and the bar already tell them apart.
 *
 * @module deck/ThemeDetector
 */
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import type { DetectedTheme } from "@/lib/deck/themes";

interface ThemeDetectorProps {
  readonly themes?: readonly DetectedTheme[];
  readonly maxThemes?: number;
  readonly className?: string;
}

function ConfidenceBar({ confidence }: { readonly confidence: number }) {
  const pct = Math.round(confidence * 100);
  return (
    <div className="w-12 h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
      <div
        className="h-full rounded-full bg-current"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ThemeDetector({
  themes,
  maxThemes = 3,
  className,
}: ThemeDetectorProps) {
  const t = useTranslations("deck");
  const topThemes = (themes ?? []).slice(0, maxThemes);

  if (topThemes.length === 0) {
    return (
      <div
        className={cn(
          "rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4",
          className
        )}
      >
        <h3 className="text-xs text-[var(--text-secondary)] mb-2">
          {t("stats.archetypes")}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] italic">
          {t("stats.archetypesEmpty")}
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg bg-[var(--surface)] border border-[var(--line)] p-4 space-y-3",
        className
      )}
    >
      <h3 className="text-xs text-[var(--text-secondary)]">
        {t("stats.archetypes")}
      </h3>
      <div className="flex flex-wrap gap-2">
        {topThemes.map((theme) => (
          <div
            key={theme.name}
            className="flex flex-wrap items-center gap-x-1.5 px-2 py-1 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)]"
          >
            {/* Archetype names are MTG jargon carried by the domain data —
                left as-is, like card names. */}
            <span>{theme.name}</span>
            <ConfidenceBar confidence={theme.confidence} />
            <span className="font-normal text-[var(--text-secondary)]">
              {t("stats.archetypeConfidence", {
                percent: Math.round(theme.confidence * 100),
                keywords: theme.matchedKeywords.slice(0, 3).join(", "),
              })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
