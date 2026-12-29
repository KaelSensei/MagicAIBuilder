"use client";
/**
 * One row a printing rule would change: the printing the deck holds and the one the rule gives, both
 * in words (I-57 requirements 4.1 and 7.1).
 *
 * Deck building (ui). The pictures add to the words, so they have no text of their own.
 *
 * @module deck/PrintingReviewRow
 */
import Image from "next/image";
import { useId, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useGroupList } from "@/components/settings/printings/PrintingRuleSummary";
import { formatUsdPrice } from "@/i18n/number-format";
import type {
  PrintingDetails,
  PrintingReviewLine,
} from "@/lib/deck/printing-review-answer";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

interface PrintingReviewRowProps {
  readonly line: PrintingReviewLine;
  readonly isChecked: boolean;
  readonly onToggle: () => void;
}

/** The checkbox carries the card's name; the two printings describe it. */
export function PrintingReviewRow({
  line: { name, quantity, current, proposed },
  isChecked,
  onToggle,
}: PrintingReviewRowProps) {
  const t = useTranslations("deck.printingRule");
  const tPreview = useTranslations("settings.printings.preview");
  const groupList = useGroupList();
  const printingsId = useId();
  return (
    <li className="space-y-2 py-3">
      <label className="flex min-h-11 items-center gap-3 font-medium text-[var(--text-primary)]">
        <input
          type="checkbox"
          checked={isChecked}
          onChange={onToggle}
          aria-describedby={printingsId}
          className="h-5 w-5 shrink-0 accent-[var(--accent)]"
        />
        <span className="min-w-0 break-words">
          {quantity > 1 ? t("copies", { name, quantity }) : name}
        </span>
      </label>
      <div id={printingsId} className="grid gap-3 text-xs sm:grid-cols-2">
        <Printing
          title={t("now")}
          printing={current}
          details={current.details}
        />
        <Printing
          title={t("next")}
          printing={proposed}
          details={proposed.details}
        >
          {proposed.brokenExclusions.length > 0 && (
            <p>
              {tPreview("fallback", {
                groups: groupList(proposed.brokenExclusions),
              })}
            </p>
          )}
        </Printing>
      </div>
    </li>
  );
}

function Printing({
  title,
  printing: { imageUri, priceUsd, source },
  details,
  children,
}: {
  readonly title: string;
  readonly printing:
    PrintingReviewLine["current"] | PrintingReviewLine["proposed"];
  readonly details: PrintingDetails | null;
  readonly children?: ReactNode;
}) {
  const t = useTranslations("deck.printingRule");
  const locale = useLocale();
  return (
    <div className="flex gap-3">
      {imageUri && (
        <Image
          src={normalizeScryfallImageUrl(imageUri)}
          alt=""
          width={488}
          height={680}
          unoptimized
          loading="lazy"
          className="h-auto w-14 shrink-0 self-start rounded-[var(--radius-card)]"
        />
      )}
      <div className="min-w-0 space-y-0.5 break-words">
        <p className="font-medium text-[var(--text-primary)]">{title}</p>
        {details ? (
          <DetailsLines details={details} />
        ) : (
          <p>{t("notDescribed")}</p>
        )}
        <p>
          {priceUsd === null ? t("noPrice") : formatUsdPrice(locale, priceUsd)}
        </p>
        <p>{t(`source.${source}`)}</p>
        {children}
      </div>
    </div>
  );
}

/** Set, collector number and treatments. */
function DetailsLines({
  details: { setName, setCode, collectorNumber, treatments },
}: {
  readonly details: PrintingDetails;
}) {
  const t = useTranslations("settings.printings.preview");
  const format = useFormatter();
  return (
    <>
      <p>
        {t("set", {
          set: setName,
          code: setCode.toUpperCase(),
          number: collectorNumber,
        })}
      </p>
      <p>
        {treatments.length > 0
          ? format.list(treatments.map((name) => t(`treatments.${name}`)))
          : t("ordinary")}
      </p>
    </>
  );
}
