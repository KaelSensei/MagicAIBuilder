"use client";
/**
 * The Theme panel's reading of the deck: the coverage as a count, the
 * on-theme cards under the handle that matched, and the off-theme cards under
 * their stored category.
 *
 * Deck analysis (ui), I-102 requirements 1.2, 1.3 and 3.2. The coverage is a
 * count and never a grade: no template rates the deck. On and off theme are
 * told apart by their heading's word and icon, not by colour alone. An
 * off-theme card whose category names a role offers on-theme alternatives for
 * it (slice 4, `ThemeAlternativesSlot`).
 * Not responsible for: the count (`themeCoverage`) or the grouping
 * (`theme-panel-groups.ts`).
 *
 * @module components/deck/ThemeCoverageView
 */
import { useId, useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, CircleDashed } from "lucide-react";
import type { ThemeCoverage } from "@/lib/deck/theme-coverage";
import type { DeckTheme, ThemeEvidence } from "@/lib/deck/theme-match";
import { isRoleCategory } from "@/lib/deck/theme-role";
import type { Deck } from "@/lib/deck/types";
import { ThemeAlternativesSlot } from "./ThemeAlternativesSlot";
import { ThemeCardGroup, ThemeCardRow } from "./ThemeCardGroup";
import { offThemeGroups, onThemeGroups } from "./theme-panel-groups";
import { useHandleName } from "./use-handle-name";

/** A titled region of the panel: on theme or off theme. */
function ThemeSection({
  icon,
  title,
  children,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3
        id={headingId}
        className="flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]"
      >
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

interface ThemeCoverageViewProps {
  /** The theme the coverage read */
  readonly theme: DeckTheme;
  readonly coverage: ThemeCoverage;
  /** The deck counted, which an on-theme alternative joins */
  readonly deck: Deck;
  /** Brings the player back to the theme's handles */
  readonly onChangeHandles: () => void;
}

/** The off-theme cards by category, each with why, and with on-theme alternatives for its role. */
function OffThemeSection({
  theme,
  coverage,
  deck,
  onChangeHandles,
}: ThemeCoverageViewProps) {
  const t = useTranslations("builder.theme");
  const tCategory = useTranslations("builder.categories");
  const offGroups = useMemo(() => offThemeGroups(coverage), [coverage]);
  const offThemeReason = (matched: number) =>
    matched === 0
      ? t("noMatch")
      : t("partialMatch", { matched, total: theme.handles.length });

  return (
    <ThemeSection
      icon={<CircleDashed aria-hidden="true" className="h-3.5 w-3.5" />}
      title={t("offTheme")}
    >
      {offGroups.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("noOffTheme")}
        </p>
      ) : null}
      {offGroups.map((group) => (
        <ThemeCardGroup
          key={group.category}
          title={tCategory(group.category)}
          emptyText={t("noOffTheme")}
        >
          {group.cards.map((entry) => (
            <ThemeCardRow
              key={entry.key}
              entry={entry}
              reason={offThemeReason(entry.matchedHandles)}
            >
              {isRoleCategory(group.category) ? (
                <ThemeAlternativesSlot
                  cardName={entry.cardName}
                  category={group.category}
                  theme={theme}
                  deck={deck}
                  onChangeHandles={onChangeHandles}
                />
              ) : null}
            </ThemeCardRow>
          ))}
        </ThemeCardGroup>
      ))}
    </ThemeSection>
  );
}

/** Shows how many cards are on theme, and which, with why. */
export function ThemeCoverageView({
  theme,
  coverage,
  ...rest
}: ThemeCoverageViewProps) {
  const t = useTranslations("builder.theme");
  const handleName = useHandleName();
  const onGroups = useMemo(
    () => onThemeGroups(coverage, theme),
    [coverage, theme]
  );
  const evidenceText = (evidence: ThemeEvidence) =>
    t("evidence", {
      field: t(`fields.${evidence.field}`),
      excerpt: evidence.excerpt,
    });

  return (
    <div className="flex flex-col gap-3">
      <output className="text-sm font-semibold text-[var(--text-primary)]">
        {t("coverage", {
          onTheme: coverage.onTheme,
          denominator: coverage.denominator,
        })}
      </output>
      <ThemeSection
        icon={<CircleCheck aria-hidden="true" className="h-3.5 w-3.5" />}
        title={t("onTheme")}
      >
        {onGroups.map((group) => (
          <ThemeCardGroup
            key={group.handleIndex}
            title={handleName(group.handle)}
            emptyText={t("noCardForHandle")}
          >
            {group.cards.map((entry) => (
              <ThemeCardRow
                key={entry.key}
                entry={entry}
                reason={evidenceText(entry.evidence)}
              />
            ))}
          </ThemeCardGroup>
        ))}
      </ThemeSection>
      <OffThemeSection theme={theme} coverage={coverage} {...rest} />
    </div>
  );
}
