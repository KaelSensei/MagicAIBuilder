"use client";
/**
 * The bracket, the legality and the price of two lists, before and after (I-55 3.6).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`.
 *
 * @module builder/builds/ComparedFigures
 */
import { useMemo, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import { isDeckFormat } from "@/lib/deck/formats";
import { EstimateWords, LegalityWords } from "./FigureWords";
import { PriceChangeWords, PriceWords } from "./PriceWords";
import {
  useListFigures,
  type FiguresOfLists,
  type ListFigures,
} from "./use-list-figures";

/** A list with its name. */
interface NamedList {
  readonly name: string;
  readonly cards: readonly BuildCard[];
}

/** Props of {@link ComparedFigures}. */
export interface ComparedFiguresProps {
  /** The deck's stored format. */
  readonly format: string;
  readonly before: NamedList;
  readonly after: NamedList;
}

/** The table, and the difference in price under it. */
export function ComparedFigures({
  format: stored,
  before,
  after,
}: ComparedFiguresProps) {
  const t = useTranslations("builder.builds.figures");
  const format = isDeckFormat(stored) ? stored : "commander";
  const lists = useMemo(
    () => [before.cards, after.cards],
    [before.cards, after.cards]
  );
  const { figures, read, retry } = useListFigures(lists, format);
  const [first, second] = figures;
  const bracketOf = ({ assessment, combos }: ListFigures) =>
    assessment ? (
      <EstimateWords estimate={assessment.estimate} combos={combos} />
    ) : (
      t("compared.noBrackets")
    );

  return (
    <div className="space-y-2">
      <table className="w-full table-fixed border-collapse text-left text-xs [overflow-wrap:anywhere]">
        <caption className="sr-only">{t("compared.title")}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-1/4 py-1 pr-2 align-bottom">
              <span className="sr-only">{t("compared.figure")}</span>
            </th>
            {[before.name, after.name].map((name, index) => (
              <th
                key={index === 0 ? "before" : "after"}
                scope="col"
                className="py-1 pr-2 align-bottom font-medium"
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <FigureRow
            label={t("compared.bracket")}
            before={bracketOf(first)}
            after={bracketOf(second)}
          />
          <FigureRow
            label={t("compared.legality")}
            before={<LegalityWords mark={first.legality} format={format} />}
            after={<LegalityWords mark={second.legality} format={format} />}
          />
          <FigureRow
            label={t("compared.price")}
            before={first.price && <PriceWords price={first.price} />}
            after={second.price && <PriceWords price={second.price} />}
          />
        </tbody>
      </table>
      <ComparedPrice
        before={first.price}
        after={second.price}
        read={read}
        onRetry={retry}
      />
    </div>
  );
}

/** One figure of the two lists. Its height is held from the start. */
function FigureRow({
  label,
  before,
  after,
}: {
  readonly label: string;
  readonly before: ReactNode;
  readonly after: ReactNode;
}) {
  return (
    <tr className="h-16 border-t border-[var(--line)] align-top sm:h-11">
      <th scope="row" className="py-1.5 pr-2 font-medium">
        {label}
      </th>
      <td className="py-1.5 pr-2">{before}</td>
      <td className="py-1.5 pr-2">{after}</td>
    </tr>
  );
}

/** What the price gains or loses, and when the prices were read. */
function ComparedPrice({
  before,
  after,
  read,
  onRetry,
}: {
  readonly before: ListFigures["price"];
  readonly after: ListFigures["price"];
  readonly read: FiguresOfLists["read"];
  readonly onRetry: () => void;
}) {
  const t = useTranslations("builder.builds.figures");
  const tPrice = useTranslations("deck.scryfallTotals");
  const { dateTime } = useFormatter();
  return (
    <div className="min-h-12 space-y-1 text-xs text-[var(--text-secondary)]">
      {read.kind === "loading" && <p>{tPrice("loading")}</p>}
      {read.kind === "failed" && (
        <>
          <p role="alert">{tPrice("failed")}</p>
          <Button variant="secondary" onClick={onRetry}>
            {tPrice("retry")}
          </Button>
        </>
      )}
      {read.kind === "ready" && before && after && (
        <>
          <p className="font-medium text-[var(--text-primary)]">
            <PriceChangeWords before={before} after={after} wording="lists" />
          </p>
          <p>
            {t("readAt", {
              date: dateTime(new Date(read.at), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
          </p>
        </>
      )}
    </div>
  );
}
