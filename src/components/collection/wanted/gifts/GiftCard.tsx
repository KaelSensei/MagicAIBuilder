/**
 * One card of the gift page: its picture, and what to ask for in whole sentences.
 *
 * Collection context (ui), no state. Its reader may know nothing of Magic, so a word of the trade is
 * quoted beside what it means: a shop knows the word, the reader the meaning.
 *
 * @module components/collection/wanted/gifts/GiftCard
 */
import { useLocale, useTranslations } from "next-intl";
import { WholeCard } from "@/components/deck/WholeCard";
import { formatLocalizedDate, formatUsdPrice } from "@/i18n/number-format";
import type { Gift } from "@/lib/collection/wanted/gifts/gift-page";

interface GiftCardProps {
  readonly gift: Gift;
  /** The id of its name, which names the list item around it. */
  readonly nameId: string;
  /** Whether the page gives prices: without them, a missing one is not worth a word. */
  readonly showPrices: boolean;
  /** Whether the picture is on screen as the page opens. */
  readonly loadsFirst: boolean;
}

/** What one copy of the version pictured costs, or that nobody knows. */
function PriceLine({ price }: Pick<Gift, "price">) {
  const t = useTranslations("collection.giftPage.price");
  const locale = useLocale();
  if (!price) return <p>{t("none")}</p>;
  return (
    <p>
      {t(price.finish, {
        price: formatUsdPrice(locale, price.usd),
        date: formatLocalizedDate(locale, new Date(price.readAt)),
      })}
    </p>
  );
}

export function GiftCard({
  gift,
  nameId,
  showPrices,
  loadsFirst,
}: GiftCardProps) {
  const t = useTranslations("collection.giftPage");
  const pictured = { set: gift.setName, number: gift.collectorNumber };
  return (
    <div className="flex items-start gap-4">
      <div className="w-28 shrink-0 sm:w-36">
        <WholeCard
          name={gift.cardName}
          imageUri={gift.imageUri ?? ""}
          loadsFirst={loadsFirst}
        />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5 text-sm break-words text-[var(--text-secondary)]">
        <h2
          id={nameId}
          className="text-base font-semibold text-[var(--text-primary)]"
        >
          {gift.cardName}
        </h2>
        <p className="text-[var(--text-primary)]">
          {t(`priority.${gift.priority}`)} ·{" "}
          {t("copies", { count: gift.copies })}
        </p>
        <p>{t(`version.${gift.version}`, pictured)}</p>
        {gift.version !== "exact" && <p>{t("pictured", pictured)}</p>}
        <p>{t(`finish.${gift.finish}`)}</p>
        <p>{t(`language.${gift.language}`)}</p>
        <p>{t(`condition.${gift.minCondition}`)}</p>
        {showPrices && <PriceLine price={gift.price} />}
      </div>
    </div>
  );
}
