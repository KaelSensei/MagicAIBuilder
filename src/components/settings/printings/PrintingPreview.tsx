"use client";
/**
 * Three cards under the rule on screen, saved or not (I-57 requirement 7.2).
 *
 * Every card keeps its place and its size while an answer loads or fails, so the
 * page never moves. The rule can be read and saved without any answer.
 *
 * @module components/settings/printings/PrintingPreview
 */
import { useId } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { WholeCard } from "@/components/deck/WholeCard";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { cn } from "@/components/ui/utils";
import type { PrintingPreferenceFields } from "@/lib/printing/printing-preference";
import {
  PREVIEW_CARD_NAMES,
  type PreviewedCard,
  type PreviewedPrinting,
} from "@/lib/printing/printing-preview";
import { PreviewRefusal, requestPreview } from "./printing-rule-requests";
import { useGroupList } from "./PrintingRuleSummary";

const PLACES: readonly PreviewedCard[] = PREVIEW_CARD_NAMES.map((name) => ({
  kind: "unavailable",
  name,
}));

/** Set, number, treatments and price of a printing, all in words (requirement 7.1). */
function PrintingFactsLines({
  printing,
  treatments,
}: {
  readonly printing: PreviewedPrinting;
  readonly treatments: string;
}) {
  const t = useTranslations("settings.printings.preview");
  const format = useFormatter();
  const groupList = useGroupList();
  const { priceUsd, brokenExclusions } = printing;
  return (
    <>
      <p>
        {t("set", {
          set: printing.setName,
          code: printing.setCode.toUpperCase(),
          number: printing.collectorNumber,
        })}
      </p>
      <p>{treatments}</p>
      <p>
        {priceUsd === null
          ? t("noPrice")
          : format.number(priceUsd, { style: "currency", currency: "USD" })}
      </p>
      {brokenExclusions.length > 0 && (
        <p className="text-[var(--text-primary)]">
          {t("fallback", { groups: groupList(brokenExclusions) })}
        </p>
      )}
    </>
  );
}

function PreviewCard({
  card,
  isLoading,
}: {
  readonly card: PreviewedCard;
  readonly isLoading: boolean;
}) {
  const t = useTranslations("settings.printings.preview");
  const format = useFormatter();
  const isChosen = card.kind === "chosen";
  const treatments =
    isChosen && card.treatments.length > 0
      ? format.list(card.treatments.map((name) => t(`treatments.${name}`)))
      : t("ordinary");
  return (
    <li className="flex gap-3 sm:block sm:space-y-2">
      <div className="w-28 shrink-0 sm:w-full">
        <WholeCard
          name={
            isChosen
              ? t("alt", { name: card.name, set: card.setName, treatments })
              : card.name
          }
          imageUri={isChosen ? card.imageUri : ""}
        />
      </div>
      <div className="min-w-0 space-y-0.5 text-xs break-words text-[var(--text-secondary)] sm:min-h-32">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {card.name}
        </p>
        {isChosen ? (
          <PrintingFactsLines printing={card} treatments={treatments} />
        ) : (
          <p>{t(isLoading ? "loading" : card.kind)}</p>
        )}
      </div>
    </li>
  );
}

/**
 * The three cards, for the rule on screen.
 *
 * @param fields - the rule; the player's own copies do not change the preview
 */
export function PrintingPreview({
  fields,
}: {
  readonly fields: PrintingPreferenceFields;
}) {
  const t = useTranslations("settings.printings.preview");
  const headingId = useId();
  const previewed = { ...fields, ownedFirst: false };
  const preview = useQuery({
    queryKey: ["printing-preview", previewed],
    queryFn: ({ signal }) => requestPreview(previewed, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const isLoading = preview.isPending || preview.isPlaceholderData;
  const cards = preview.data ?? PLACES;
  const isTooMany =
    preview.error instanceof PreviewRefusal &&
    preview.error.reason === "tooMany";
  const isIncomplete =
    !isLoading && cards.some(({ kind }) => kind === "unavailable");

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <h2
        id={headingId}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">{t("explain")}</p>
      <ul
        aria-busy={isLoading}
        className={cn(
          "grid gap-4 sm:grid-cols-3",
          preview.isPlaceholderData && "opacity-60"
        )}
      >
        {cards.map((card) => (
          <PreviewCard key={card.name} card={card} isLoading={isLoading} />
        ))}
      </ul>
      {isIncomplete && (
        <div className="space-y-2">
          <ErrorLine className="text-sm">
            {t(isTooMany ? "tooMany" : "failed")}
          </ErrorLine>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void preview.refetch()}
          >
            {t("retry")}
          </Button>
        </div>
      )}
    </section>
  );
}
