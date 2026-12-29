"use client";
/**
 * The statement of reasons of the decision that hides one item, read from the
 * author's own decisions.
 *
 * Community context (ui). `HiddenNotice` loads it on demand. Several notices on
 * a page share one request.
 *
 * @module components/community/HidingReasons
 */
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchOwnStatements } from "@/lib/community/moderation/decision-client";
import type { ModeratedTarget } from "@/lib/community/moderation/decision-contract";
import { StatementText } from "./StatementText";

/** The cache key of the player's own decisions. */
export const OWN_STATEMENTS_KEY = ["moderation", "own-statements"] as const;

/** Why the player's `target` is hidden. */
export function HidingReasons({
  target,
}: {
  readonly target: ModeratedTarget;
}) {
  const t = useTranslations("deck.hiddenContent");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: OWN_STATEMENTS_KEY,
    queryFn: fetchOwnStatements,
  });
  if (isPending) return <p>{t("loading")}</p>;
  if (isError) {
    return (
      <p role="alert">
        {t("failed")}{" "}
        <button
          type="button"
          onClick={() => void refetch()}
          className="font-semibold underline"
        >
          {t("retry")}
        </button>
      </p>
    );
  }
  const statement = data.statements.find(
    ({ isInForce, target: { type, id } }) =>
      isInForce && type === target.type && id === target.id
  );
  return statement ? (
    <StatementText statement={statement} />
  ) : (
    <p>{t("noReasons")}</p>
  );
}
