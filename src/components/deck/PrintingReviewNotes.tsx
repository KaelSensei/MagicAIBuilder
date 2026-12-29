"use client";
/**
 * What stands around a printing review's lines: the deck's cost before and after, the prices nobody
 * knows, and the cards the rule leaves as they are (I-57 requirement 4.1, AC-57-05).
 *
 * Deck building (ui).
 *
 * @module deck/PrintingReviewNotes
 */
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { formatUsdPrice } from "@/i18n/number-format";
import {
  deckTotals,
  type DeckTotal,
  type PrintingReview,
  type UndecidedCard,
  type UndecidedReason,
} from "@/lib/deck/printing-review-answer";

interface TotalsProps {
  readonly review: PrintingReview;
  readonly checkedIds: ReadonlySet<string>;
}

/** The deck's cost now and after, never a zero for an unknown one (AC-57-05). */
export function Totals({ review, checkedIds }: TotalsProps) {
  const t = useTranslations("deck.printingRule.totals");
  const locale = useLocale();
  const { before, after } = deckTotals(review, checkedIds);
  const words = ({ usd }: DeckTotal) =>
    usd === null ? t("unknown") : formatUsdPrice(locale, usd);
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-1">
      {[
        { label: t("before"), total: before },
        { label: t("after"), total: after },
      ].map(({ label, total }) => (
        <div key={label} className="flex gap-2">
          <dt>{label}</dt>
          <dd className="font-medium text-[var(--text-primary)]">
            {words(total)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Where the prices come from, and the cards the totals leave out. */
export function UnpricedCards({ review, checkedIds }: TotalsProps) {
  const t = useTranslations("deck.printingRule.totals");
  const { before, after } = deckTotals(review, checkedIds);
  const [now, then] = [before, after].map(({ unpriced }) =>
    unpriced.join(", ")
  );
  return (
    <div className="space-y-1 text-xs break-words">
      <p>{t("source")}</p>
      {now === then ? (
        now && <p>{t("unpriced", { names: now })}</p>
      ) : (
        <>
          {now && <p>{t("unpricedBefore", { names: now })}</p>}
          {then && <p>{t("unpricedAfter", { names: then })}</p>}
        </>
      )}
    </div>
  );
}

const REASONS: readonly UndecidedReason[] = [
  "unavailable",
  "none",
  "twin",
  "overLimit",
];

/** The cards the rule could not settle, by name, one line for each reason. */
export function UndecidedCards({
  undecided,
}: {
  readonly undecided: readonly UndecidedCard[];
}) {
  const t = useTranslations("deck.printingRule");
  const byReason = Map.groupBy(undecided, ({ why }) => why);
  return REASONS.map((why) => {
    const cards = byReason.get(why);
    return (
      cards && (
        <p key={why}>
          {t(`left.${why}`, {
            count: cards.length,
            names: cards.map(({ name }) => name).join(", "),
          })}
        </p>
      )
    );
  });
}

/** The rows that follow the rule already, and the cards it could not settle. */
export function LeftAlone({
  review: { undecided, followingCount },
  onReviewAgain,
}: {
  readonly review: PrintingReview;
  readonly onReviewAgain: () => void;
}) {
  const t = useTranslations("deck.printingRule");
  return (
    <div className="space-y-2 break-words">
      {followingCount > 0 && <p>{t("following", { count: followingCount })}</p>}
      <UndecidedCards undecided={undecided} />
      {undecided.some(({ why }) => why === "unavailable") && (
        <Button variant="secondary" onClick={onReviewAgain}>
          {t("lookAgain")}
        </Button>
      )}
    </div>
  );
}
