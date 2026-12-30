"use client";
/**
 * The owner's theme beside a Rule 0 sheet's declared fields (I-102 slice 5).
 *
 * Deck building, ui. It names the handles as the Theme panel does, then the
 * count, and says which of the two is the owner's and which is the site's
 * (requirement 5.1). It has its own name, apart from the calculated bracket,
 * because the estimate never reads the theme (5.2).
 *
 * @module deck/RuleZeroThemeCount
 */
import { useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { CountedTheme } from "@/lib/rule-zero/counted-theme";
import { useHandleName } from "./use-handle-name";

interface RuleZeroThemeCountProps {
  readonly counted: CountedTheme;
}

/** The theme's handles, the cards on them, and who named and who counted. */
export function RuleZeroThemeCount({ counted }: RuleZeroThemeCountProps) {
  const t = useTranslations("ruleZero.theme");
  const tTheme = useTranslations("builder.theme");
  const format = useFormatter();
  const handleName = useHandleName();
  const labelId = useId();
  const { theme, onTheme, denominator } = counted;

  return (
    <aside
      aria-labelledby={labelId}
      className="space-y-1 rounded border border-[var(--line)] p-2"
    >
      <p
        id={labelId}
        className="text-sm font-medium text-[var(--text-primary)]"
      >
        {t("label")}
      </p>
      <p className="break-words text-sm text-[var(--text-secondary)]">
        {t("line", {
          handles: format.list(theme.handles.map(handleName), {
            type: theme.match === "any" ? "disjunction" : "conjunction",
          }),
          coverage: tTheme("coverage", { onTheme, denominator }),
        })}
      </p>
      <p className="text-xs text-[var(--text-secondary)]">{t("origin")}</p>
    </aside>
  );
}
