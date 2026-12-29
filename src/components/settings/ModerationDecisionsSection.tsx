"use client";
/**
 * The moderators' decisions about the player's content, on Settings → Account:
 * each with its statement of reasons, those since lifted or about something
 * deleted included (I-38 requirement 3.3).
 *
 * Shown only to a player who has one, or when they cannot be read.
 *
 * @module components/settings/ModerationDecisionsSection
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_STATEMENTS_KEY } from "@/components/community/HidingReasons";
import { StatementText } from "@/components/community/StatementText";
import { fetchOwnStatements } from "@/lib/community/moderation/decision-client";
import type { DecisionStatement } from "@/lib/community/moderation/decision-contract";

/** What became of the item, in a word. */
function stateOf({
  action,
  isInForce,
}: DecisionStatement): "hidden" | "lifted" | "restored" {
  if (action === "restore") return "restored";
  return isInForce ? "hidden" : "lifted";
}

/** The section, or nothing when no decision concerns the player. */
export function ModerationDecisionsSection() {
  const t = useTranslations("deck.hiddenContent");
  const tKind = useTranslations("deck.moderation.kinds");
  const { data, isError } = useQuery({
    queryKey: OWN_STATEMENTS_KEY,
    queryFn: fetchOwnStatements,
  });
  const statements = data?.statements ?? [];
  if (statements.length === 0 && !isError) return null;

  return (
    <section
      aria-labelledby="moderation-decisions-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id="moderation-decisions-heading"
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      {isError ? (
        <p role="alert" className="text-sm text-[var(--tone-danger)]">
          {t("failed")}
        </p>
      ) : null}
      <ul className="divide-y divide-[var(--line)] empty:hidden">
        {statements.map((statement) => (
          <li key={statement.id} className="space-y-1 py-3 text-sm">
            <p className="font-medium wrap-anywhere">
              {statement.name ?? t("deleted")}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {tKind(statement.target.type)}
              {" · "}
              {t(`states.${stateOf(statement)}`)}
            </p>
            <StatementText statement={statement} />
          </li>
        ))}
      </ul>
    </section>
  );
}
