"use client";
/**
 * The head of the builder's bracket badge: the bracket shown, labelled for
 * what it is, with its official name and the beta mark, and the deck's target
 * beside it when they differ (I-77 requirements 1.2, 1.4 and 1.6).
 *
 * Deck building (ui), inside `BracketIndicator`, which decides the bracket
 * shown: the assessment's estimate, or the bracket the owner set by hand.
 *
 * @module deck/BracketBadgeHeader
 */
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/components/ui/utils";
import type { BracketLevel } from "@/lib/deck/types";
import { BRACKET_TEXT } from "./bracket-badge-styles";

interface BracketBadgeHeaderProps {
  /** The bracket the badge shows: the estimate, or the owner's when set by hand. */
  readonly displayBracket: BracketLevel;
  /** True when the owner set the bracket by hand: labelled "set by you", not "estimated". */
  readonly isOverridden: boolean;
  /** The deck's target bracket, shown beside the badge's number when it differs. */
  readonly targetBracket?: BracketLevel;
}

/** The badge's label, number, name and beta mark, and the target beside them. */
export function BracketBadgeHeader({
  displayBracket,
  isOverridden,
  targetBracket,
}: BracketBadgeHeaderProps) {
  const t = useTranslations("deck");
  const bracketName = (level: BracketLevel) => t(`bracket.name.${level}`);
  return (
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide mb-1">
          {isOverridden ? t("bracket.setByYou") : t("bracketAudit.estimated")}
        </p>
        <AnimatePresence mode="wait">
          <motion.div
            key={displayBracket}
            className="flex items-baseline gap-2"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25 }}
          >
            <span
              className={cn("text-4xl font-bold", BRACKET_TEXT[displayBracket])}
            >
              {displayBracket}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">
              {bracketName(displayBracket)}
            </span>
            {/* Wizards still labels the Commander Brackets beta (I-77 1.4). */}
            <span className="rounded border border-[var(--border)] px-1 text-[10px] font-medium uppercase tracking-wide text-[var(--text-secondary)]">
              {t("bracketAudit.beta")}
            </span>
          </motion.div>
        </AnimatePresence>
      </div>

      {targetBracket && targetBracket !== displayBracket && (
        <div className="text-right">
          <p className="text-xs text-[var(--text-secondary)] mb-1">
            {t("bracket.target")}
          </p>
          <span
            className={cn("text-xl font-semibold", BRACKET_TEXT[targetBracket])}
          >
            {targetBracket}
          </span>
          <span className="text-xs text-[var(--text-secondary)] ml-1">
            {bracketName(targetBracket)}
          </span>
        </div>
      )}
    </div>
  );
}
