"use client";
/**
 * Card names in the bracket audit, one per line: a name may hold a comma
 * ("Chatterfang, Squirrel General"), so names are never joined into one
 * sentence. Names stay as the card data gives them.
 *
 * Deck building (ui), shared by the floor rows and the "Cards no rule
 * classifies" block (I-77 requirements 2.1 and 4.2).
 *
 * @module deck/BracketAuditCardNames
 */
import { useTranslations } from "next-intl";

interface BracketAuditCardNamesProps {
  /** Distinct names of cards or combos (the assessment sorts them and keeps each once). */
  readonly names: readonly string[];
}

/** Lists card names, or says there is none. */
export function BracketAuditCardNames({ names }: BracketAuditCardNamesProps) {
  const t = useTranslations("deck.bracketAudit");
  if (names.length === 0) {
    return <p className="text-[var(--text-secondary)]">{t("noCards")}</p>;
  }
  return (
    <ul className="space-y-0.5">
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}
