"use client";
/**
 * What a run of the opening simulation found, as three tables: the hands kept, the land drops of
 * turns 2 to 5, and each colour's lands over the same turns, every figure with its likely range
 * (I-21 requirements 2.1 to 2.3).
 *
 * Deck analysis (ui). Tables with captions and header cells, so no figure rests on a colour or a
 * bar. A hand no game needed says so instead of showing 0%. Shares are written like the exact
 * chances of Draw odds beside them (`CHANCE_PERCENT_FORMAT`).
 * Not responsible for: the figures (`lib/playtest/opening-simulation/`), or any verdict on them.
 *
 * @module components/deck/OpeningSimulationReport
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CHANCE_PERCENT_FORMAT } from "@/lib/deck/chance-percent-format";
import type { ObservedShare } from "@/lib/playtest/opening-simulation/observed-share";
import type {
  HandReport,
  OpeningReport,
} from "@/lib/playtest/opening-simulation/play-openings";

const QUIET_CELL =
  "py-1 pr-2 text-left font-normal text-[var(--text-secondary)]";
const FIGURE_CELL =
  "py-1 pl-2 text-right align-top font-medium text-[var(--text-primary)]";
const RANGE_CELL =
  "py-1 pl-2 text-right align-top text-[var(--text-secondary)]";

/** The three tables and the sentence that says what a likely range is. */
export function OpeningSimulationReport({
  report,
}: {
  readonly report: OpeningReport;
}) {
  const t = useTranslations("deck.openingSimulation");
  return (
    <div className="space-y-4">
      <HandsTable hands={report.hands} />
      <LandDropsTable landDrops={report.landDrops} />
      <ColoursTable colours={report.colours} />
      <p className="text-xs leading-snug text-[var(--text-secondary)]">
        {t("rangeNote")}
      </p>
    </div>
  );
}

/** A table of shares: what each row is, its share, and the share's likely range. */
function ShareTable({
  caption,
  rowColumn,
  shareColumn,
  children,
}: {
  readonly caption: string;
  readonly rowColumn: string;
  readonly shareColumn: string;
  /** The table's bodies */
  readonly children: ReactNode;
}) {
  const t = useTranslations("deck.openingSimulation");
  return (
    <table className="w-full text-xs">
      <caption className="mb-1 text-left font-medium text-[var(--text-primary)]">
        {caption}
      </caption>
      <thead>
        <tr>
          <th scope="col" className={QUIET_CELL}>
            {rowColumn}
          </th>
          <th scope="col" className={`${RANGE_CELL} font-normal`}>
            {shareColumn}
          </th>
          <th scope="col" className={`${RANGE_CELL} font-normal`}>
            {t("rangeColumn")}
          </th>
        </tr>
      </thead>
      {children}
    </table>
  );
}

/** One row: its header, then its share and range, or the words that stand for them. */
function ShareRow({
  header,
  share,
  instead,
}: {
  readonly header: ReactNode;
  readonly share: ObservedShare | null;
  /** What to say when there is no share */
  readonly instead?: string;
}) {
  const t = useTranslations("deck.openingSimulation");
  const format = useFormatter();
  const percent = (value: number) =>
    format.number(value, CHANCE_PERCENT_FORMAT);
  return (
    <tr>
      <th scope="row" className={QUIET_CELL}>
        {header}
      </th>
      {share === null ? (
        <td colSpan={2} className={RANGE_CELL}>
          {instead}
        </td>
      ) : (
        <>
          <td className={FIGURE_CELL}>{percent(share.share)}</td>
          <td className={RANGE_CELL}>
            {t("range", { low: percent(share.low), high: percent(share.high) })}
          </td>
        </>
      )}
    </tr>
  );
}

/** How often each hand a game may deal was kept, and how many were dealt. */
function HandsTable({ hands }: Pick<OpeningReport, "hands">) {
  const t = useTranslations("deck.openingSimulation.hands");
  /** The first seven, the free seven (CR 103.5c), then smaller hands by their size. */
  const nameOf = (hand: HandReport, index: number) => {
    if (index === 0) return t("first");
    return hand.isFree ? t("free") : t("smaller", { size: hand.size });
  };
  return (
    <ShareTable
      caption={t("caption")}
      rowColumn={t("handColumn")}
      shareColumn={t("keptColumn")}
    >
      <tbody className="divide-y divide-[var(--line)]">
        {hands.map((hand, index) => (
          <ShareRow
            key={`${hand.size}-${hand.isFree}`}
            header={
              <>
                <span className="block">{nameOf(hand, index)}</span>
                <span className="block text-[0.6875rem]">
                  {t("dealt", { dealt: hand.dealt })}
                </span>
              </>
            }
            share={hand.kept}
            instead={hand.dealt === 0 ? t("neverDealt") : t("alwaysKept")}
          />
        ))}
      </tbody>
    </ShareTable>
  );
}

/** By turn N, how often N lands had been drawn: a land to play on every turn (CR 305.2). */
function LandDropsTable({ landDrops }: Pick<OpeningReport, "landDrops">) {
  const t = useTranslations("deck.openingSimulation.landDrops");
  return (
    <ShareTable
      caption={t("caption")}
      rowColumn={t("turnColumn")}
      shareColumn={t("shareColumn")}
    >
      <tbody className="divide-y divide-[var(--line)]">
        {landDrops.map(({ turn, share }) => (
          <ShareRow key={turn} header={t("turn", { turn })} share={share} />
        ))}
      </tbody>
    </ShareTable>
  );
}

/** For each colour, how often a land that makes it had been drawn by each turn. */
function ColoursTable({ colours }: Pick<OpeningReport, "colours">) {
  const t = useTranslations("deck");
  if (colours.length === 0) {
    return (
      <p className="text-xs text-[var(--text-secondary)]">
        {t("openingSimulation.colours.none")}
      </p>
    );
  }
  return (
    <ShareTable
      caption={t("openingSimulation.colours.caption")}
      rowColumn={t("openingSimulation.landDrops.turnColumn")}
      shareColumn={t("openingSimulation.landDrops.shareColumn")}
    >
      {colours.map(({ colour, turns }) => (
        <tbody key={colour} className="divide-y divide-[var(--line)]">
          <tr>
            <th
              scope="rowgroup"
              colSpan={3}
              className="pt-2 pb-1 text-left font-medium text-[var(--text-primary)]"
            >
              {t(`stats.color.${colour}`)}
            </th>
          </tr>
          {turns.map(({ turn, share }) => (
            <ShareRow
              key={turn}
              header={t("drawOdds.turn", { turn })}
              share={share}
            />
          ))}
        </tbody>
      ))}
    </ShareTable>
  );
}
