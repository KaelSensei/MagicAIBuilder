"use client";
// Alert shown when banned or illegal cards are detected
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { motion } from "@/components/ui/motion";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import type { CommanderRuleIssue } from "@/lib/deck/commander-rules-check";
import { FORMAT_CONFIG, type DeckFormat } from "@/lib/deck/formats";
import { CommanderRulesSection } from "./CommanderRulesSection";
import { WarningWhy } from "./WarningWhy";

interface BanlistAlertProps {
  /** The deck's format, whose ban list names the cards. Commander when left out. */
  readonly format?: DeckFormat;
  readonly bannedCards: readonly string[];
  readonly colorViolations: readonly string[];
  /** Cards the deterministic rules check found cannot work with the commander. */
  readonly rulesIssues?: readonly CommanderRuleIssue[];
  readonly onDismiss?: () => void;
  readonly className?: string;
}

const NO_RULES_ISSUES: readonly CommanderRuleIssue[] = [];

export function BanlistAlert({
  format = "commander",
  bannedCards,
  colorViolations,
  rulesIssues = NO_RULES_ISSUES,
  onDismiss,
  className,
}: BanlistAlertProps) {
  const t = useTranslations("deck");
  const tRules = useTranslations("commanderRules");
  const hasIssues =
    bannedCards.length > 0 ||
    colorViolations.length > 0 ||
    rulesIssues.length > 0;
  const [expanded, setExpanded] = useState(false);
  const formatName = FORMAT_CONFIG[format].label;

  const issueSummary = useMemo(() => {
    const parts: string[] = [];
    if (bannedCards.length > 0)
      parts.push(t("banlist.banned", { count: bannedCards.length }));
    if (colorViolations.length > 0)
      parts.push(t("banlist.colorId", { count: colorViolations.length }));
    if (rulesIssues.length > 0)
      parts.push(tRules("summary", { count: rulesIssues.length }));
    return parts.join(" \u2022 ");
  }, [
    bannedCards.length,
    colorViolations.length,
    rulesIssues.length,
    t,
    tRules,
  ]);

  return (
    <AnimatePresence>
      {hasIssues && (
        <motion.div
          className={cn(
            "rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-fill)]",
            className
          )}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
        >
          <div className="flex items-center gap-2 p-2.5 max-sm:py-0 max-sm:pr-0 max-sm:pl-3">
            <StatusIcon status="error" className="h-4 w-4" />

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-w-0 flex-1 flex items-center gap-2 text-left max-sm:min-h-11 max-sm:outline-offset-[-2px]"
              aria-expanded={expanded}
              aria-label={t("banlist.toggleWarnings")}
            >
              <span className="text-xs font-medium text-[var(--tone-danger)] max-sm:shrink-0">
                {t("banlist.deckWarnings")}
              </span>
              <span className="text-xs text-[var(--text-secondary)] truncate">
                {issueSummary}
              </span>
              <span className="ml-auto text-[var(--text-secondary)]">
                {expanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </span>
            </button>

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label={t("banlist.dismissWarnings")}
                className="flex items-center justify-center rounded-md p-1 max-sm:min-h-11 max-sm:min-w-11 max-sm:outline-offset-[-2px] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {expanded && (
            <div className="border-t border-[var(--tone-danger-border)] px-3 pb-3 pt-2.5 space-y-2">
              {bannedCards.length > 0 && (
                <section aria-labelledby="banned-cards-heading">
                  <p className="text-xs font-medium text-[var(--tone-danger)]">
                    <span id="banned-cards-heading">{t("banlist.bannedInFormat", { format: formatName })}</span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {t("banlist.bannedExplanation", { format: formatName })}
                  </p>
                  <WarningWhy warning="banned" format={format} />
                  <ul className="text-xs text-[var(--tone-danger)] mt-1 space-y-0.5">
                    {bannedCards.map((name) => (
                      <li key={name}>• {name}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-xs font-medium text-[var(--tone-danger)]">
                    {t("banlist.bannedAction")}
                  </p>
                </section>
              )}
              {colorViolations.length > 0 && (
                <section aria-labelledby="color-identity-heading">
                  <p className="text-xs font-medium text-[var(--tone-warning)]">
                    <span id="color-identity-heading">{t("banlist.colorIdentityViolations")}</span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {t("banlist.colorIdentityExplanation")}
                  </p>
                  <WarningWhy warning="colorIdentity" format={format} />
                  <ul className="text-xs text-[var(--tone-warning)] mt-1 space-y-0.5">
                    {colorViolations.map((name) => (
                      <li key={name}>• {name}</li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-xs font-medium text-[var(--tone-warning)]">
                    {t("banlist.colorIdentityAction")}
                  </p>
                </section>
              )}
              <CommanderRulesSection issues={rulesIssues} />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
