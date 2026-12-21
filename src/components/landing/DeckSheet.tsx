/**
 * A whole Commander deck on one sheet: the commander and the curve on one
 * side, the ninety-nine by type on the other.
 *
 * Landing (shell). Server-rendered from `sample-deck.ts`; it ships no
 * JavaScript. Every number is counted from the list it stands beside.
 *
 * @module landing/DeckSheet
 */
import { useFormatter, useTranslations } from "next-intl";
import { buildScryfallImageUrl } from "@/lib/scryfall/images";
import { cn } from "@/components/ui/utils";
import { LandingManaCost } from "./LandingManaCost";
import {
  groupCount,
  SAMPLE_COMMANDER,
  SAMPLE_DECK,
  sampleCurve,
  type CurveStep,
  type SampleDeckGroup,
  type SampleDeckGroupKey,
} from "./sample-deck";

/** On a phone the sheet stops after these two groups; the whole list is 76 lines. */
const PHONE_GROUPS: ReadonlySet<SampleDeckGroupKey> = new Set([
  "instants",
  "enchantments",
]);

/** One type of card, with its count and its lines. */
function SheetGroup({ group }: { readonly group: SampleDeckGroup }) {
  const t = useTranslations("landing");

  return (
    <div
      className={cn(
        "mb-7 break-inside-avoid",
        PHONE_GROUPS.has(group.key) ? undefined : "hidden sm:block"
      )}
    >
      <h3 className="flex items-baseline justify-between border-b border-[var(--line)] pb-1.5 text-[0.8125rem] font-medium text-[var(--text-primary)]">
        {t(`sheet.groups.${group.key}`)}
        <span className="font-normal text-[var(--text-secondary)] tabular-nums">
          {groupCount(group)}
        </span>
      </h3>
      <ul>
        {group.cards.map((card) => (
          <li
            key={card.name}
            className="flex h-[1.6875rem] items-center justify-between gap-2 text-[0.78125rem] text-[var(--text-secondary)]"
          >
            <span className="truncate">
              {card.quantity > 1 ? (
                <span className="tabular-nums">{card.quantity} </span>
              ) : null}
              {card.name}
            </span>
            <LandingManaCost manaCost={card.manaCost} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The curve as one bar per mana value, its count above it. */
function SheetCurve({ curve }: { readonly curve: readonly CurveStep[] }) {
  const t = useTranslations("landing");
  const format = useFormatter();
  const tallest = Math.max(...curve.map(({ count }) => count));
  const spells = curve.reduce((sum, { count }) => sum + count, 0);
  const average =
    curve.reduce((sum, { manaValue, count }) => sum + manaValue * count, 0) /
    spells;

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between text-[0.8125rem] text-[var(--text-primary)]">
        <span className="font-medium">{t("sheet.curve")}</span>
        <span className="text-[var(--text-secondary)] tabular-nums">
          {t("sheet.average", {
            value: format.number(average, { maximumFractionDigits: 2 }),
          })}
        </span>
      </figcaption>
      <ol className="mt-4 flex h-28 items-stretch gap-1.5">
        {curve.map(({ manaValue, count }) => (
          <li
            key={manaValue}
            className="flex flex-1 flex-col items-center justify-end text-xs text-[var(--text-secondary)] tabular-nums"
          >
            <span>{count}</span>
            <span
              aria-hidden="true"
              className="mt-1 w-full rounded-t-[0.1875rem] bg-[var(--text-primary)]"
              style={{ height: `${(count / tallest) * 58}%` }}
            />
            <span className="mt-1.5 w-full border-t border-[var(--line)] pt-1 text-center">
              {manaValue}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** The sheet itself. */
export function DeckSheet() {
  return (
    <div className="grid gap-10 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-11">
      <div className="grid grid-cols-2 gap-6 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element -- Scryfall serves the sized WebP; next/image would add its runtime to the page's first load */}
        <img
          src={buildScryfallImageUrl(SAMPLE_COMMANDER.id)}
          alt={SAMPLE_COMMANDER.name}
          width={488}
          height={680}
          loading="lazy"
          className="block h-auto w-full rounded-[var(--radius-card)]"
        />
        <div className="self-end lg:mt-8">
          <SheetCurve curve={sampleCurve()} />
        </div>
      </div>
      <div className="columns-1 gap-x-7 sm:columns-2 md:columns-3 xl:columns-4">
        {SAMPLE_DECK.map((group) => (
          <SheetGroup key={group.key} group={group} />
        ))}
      </div>
    </div>
  );
}
