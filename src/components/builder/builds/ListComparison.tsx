"use client";
/**
 * What sets two lists apart, once both are read, or why one could not be (I-55 3.6).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`.
 *
 * @module builder/builds/ListComparison
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  differenceBetween,
  differenceCount,
} from "@/lib/deck/builds/build-difference";
import { ComparedFigures } from "./ComparedFigures";
import { DifferenceGroups } from "./DifferenceGroups";
import { SwapListActions } from "./SwapListActions";
import type { Choice } from "./use-compared-choices";
import {
  useComparedList,
  type ComparedFrom,
  type ComparedList,
} from "./use-compared-list";

/** Two lists side by side, once both are read. */
export function ListComparison({
  from,
  first,
  second,
}: {
  readonly from: ComparedFrom;
  readonly first: Choice;
  readonly second: Choice;
}) {
  const t = useTranslations("builder.builds.compare");
  const before = useComparedList(from, first.side);
  const after = useComparedList(from, second.side);
  const isSameChoice = first.value === second.value;
  const difference = useMemo(
    () =>
      before.kind === "ready" && after.kind === "ready"
        ? differenceBetween(before.cards, after.cards)
        : null,
    [before, after]
  );
  const count = difference && differenceCount(difference);
  const isLoading = before.kind === "loading" || after.kind === "loading";
  const answer = () => {
    if (isSameChoice) return t("sameChoice");
    if (count !== null) return t("count", { count });
    return isLoading ? t("loading") : t("notRead");
  };

  return (
    <>
      <output className="block font-medium">{answer()}</output>
      <SwapListActions
        difference={difference}
        fileName={`${first.label} - ${second.label}`}
      />
      <ListFailure of={before} name={first.label} />
      {!isSameChoice && <ListFailure of={after} name={second.label} />}
      {!isSameChoice && before.kind === "ready" && after.kind === "ready" && (
        <ComparedFigures
          format={from.cards.format}
          before={{ name: first.label, cards: before.cards }}
          after={{ name: second.label, cards: after.cards }}
        />
      )}
      {difference && (
        <DifferenceGroups
          difference={difference}
          held={[
            { list: first.label, changes: heldIn(before) },
            {
              list: second.label,
              changes: isSameChoice ? [] : heldIn(after),
            },
          ]}
        />
      )}
    </>
  );
}

const heldIn = (list: ComparedList) => (list.kind === "ready" ? list.held : []);

/** Why a list could not be read, and what to do about it. */
function ListFailure({
  of,
  name,
}: {
  readonly of: ComparedList;
  readonly name: string;
}) {
  const t = useTranslations("builder.builds");
  if (of.kind === "gone") {
    return (
      <ErrorLine className="text-sm">{t("compare.gone", { name })}</ErrorLine>
    );
  }
  if (of.kind !== "failed") return null;
  return (
    <div className="space-y-2">
      <ErrorLine className="text-sm">
        {of.reason === "other"
          ? t("compare.loadFailed", { name })
          : t(`dialog.${of.reason}`)}
      </ErrorLine>
      <Button variant="secondary" onClick={of.retry}>
        {t("compare.retry")}
      </Button>
    </div>
  );
}
