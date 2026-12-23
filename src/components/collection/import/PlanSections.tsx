"use client";
/**
 * The lists of the import preview that come from its plan: new cards, counts
 * that change, cards left as they are, and rows added up into one card.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/PlanSections
 */
import { useTranslations } from "next-intl";
import {
  ownedKey,
  type ImportCard,
  type ImportPlan,
  type PlannedChange,
} from "@/lib/collection/import/import-plan";
import { PreviewSection } from "./PreviewSection";

const changeKey = ({ card }: PlannedChange) => ownedKey(card);

/** Every list of the plan; the counts of new and changed cards always show, zero included. */
export function PlanSections({
  plan,
  cards,
}: {
  readonly plan: ImportPlan;
  /** Every card of the file. */
  readonly cards: readonly ImportCard[];
}) {
  const t = useTranslations("collection.import.preview");
  const { created, changed, unchanged, tooMany } = plan;
  return (
    <>
      {created.length === 0 && <p>{t("created", { count: 0 })}</p>}
      <PreviewSection
        title={t("created", { count: created.length })}
        items={created}
        itemKey={changeKey}
        renderItem={({ card, to }) => (
          <>
            <CardName card={card} detail={card.condition} />
            <Figure>{t("copies", { count: to })}</Figure>
          </>
        )}
      />
      {changed.length === 0 && <p>{t("changed", { count: 0 })}</p>}
      <PreviewSection
        title={t("changed", { count: changed.length })}
        items={changed}
        itemKey={changeKey}
        renderItem={({ card, from, to }) => (
          <>
            <CardName card={card} detail={null} />
            <Figure>{t("countChange", { from: from ?? 0, to })}</Figure>
          </>
        )}
      />
      {unchanged > 0 && (
        <p className="text-[var(--text-secondary)]">
          {t("unchanged", { count: unchanged })}
        </p>
      )}
      <PreviewSection
        title={t("tooMany", { count: tooMany.length })}
        items={tooMany}
        itemKey={ownedKey}
        renderItem={(card) => <CardName card={card} detail={null} />}
      />
      <MergedRows cards={cards.filter(({ rows }) => rows > 1)} />
    </>
  );
}

function MergedRows({ cards }: { readonly cards: readonly ImportCard[] }) {
  const t = useTranslations("collection.import.preview");
  // Two conditions that become none is a loss: those rows are shown without a press.
  const differs = cards.some(({ conditionsDiffer }) => conditionsDiffer);
  return (
    <PreviewSection
      title={t("merged", { count: cards.length })}
      items={cards}
      itemKey={ownedKey}
      folded={!differs}
      renderItem={(card) => (
        <>
          <CardName
            card={card}
            detail={card.conditionsDiffer ? t("conditionsDiffer") : null}
          />
          <Figure>
            {t("mergedRows", { rows: card.rows, copies: card.quantity })}
          </Figure>
        </>
      )}
    />
  );
}

function CardName({
  card: { name, foil },
  detail,
}: {
  readonly card: ImportCard;
  readonly detail: string | null;
}) {
  const t = useTranslations("collection.import.preview");
  const details = [foil ? t("foil") : null, detail].filter(Boolean).join(", ");
  return (
    <span className="min-w-0 break-words">
      {name}
      {details && (
        <span className="block text-xs text-[var(--text-secondary)]">
          {details}
        </span>
      )}
    </span>
  );
}

function Figure({ children }: { readonly children: string }) {
  return <span className="shrink-0 tabular-nums">{children}</span>;
}
