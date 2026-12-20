"use client";
/**
 * One colour's demand table in the Mana base check (I-58 requirement 3.4): the cards that ask for
 * the colour, by mana value and pips, the most demanding first, with Karsten's sources for each
 * row. Folded by default in a native `<details>`, so the section stays short on a phone.
 *
 * Renders `buildColourSourceTargets`'s groups (`lib/deck/colour-source-targets.ts`); it computes
 * nothing.
 *
 * @module components/deck/ManaBaseDemandTable
 */
import { useTranslations } from "next-intl";

import type { DemandGroup } from "@/lib/deck/colour-source-targets";

import { NOTE_CLASS } from "./ManaBaseReferences";

/** A table cell: tight and top-aligned, so a long card list wraps under its own column. */
const CELL_CLASS = "py-0.5 pr-2 align-top";

/**
 * The fold control: at least 24 px tall (WCAG 2.2 SC 2.5.8), where one line of the 10 px note
 * text was 13.75 px. It spans the section, so only its height needs a floor.
 */
const SUMMARY_CLASS = "min-h-6 cursor-pointer py-1";

interface ManaBaseDemandTableProps {
  /** The colour's name in the player's language */
  readonly colour: string;
  /** The colour's mana symbol, such as "{W}", shown with its name (I-58 requirement 6.6) */
  readonly symbol: string;
  /** How many cards ask for the colour */
  readonly spells: number;
  readonly groups: readonly DemandGroup[];
  /** Names of the cards the player skips as not needed on curve, marked in the table (3.3) */
  readonly skipped: ReadonlySet<string>;
}

/**
 * The folded table of one colour's cards by mana value and pips.
 *
 * @param props.colour - the colour's name
 * @param props.symbol - the colour's mana symbol
 * @param props.spells - how many cards ask for the colour
 * @param props.groups - the cards, grouped by mana value and pips
 * @param props.skipped - the cards the player skips as not needed on curve
 */
export function ManaBaseDemandTable({
  colour,
  symbol,
  spells,
  groups,
  skipped,
}: ManaBaseDemandTableProps) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets.demand");
  return (
    <details className={`mt-1 ${NOTE_CLASS}`}>
      <summary className={SUMMARY_CLASS}>
        {t("summary", { colour, symbol, spells })}
      </summary>
      <table className="mt-1 w-full text-left">
        <caption className="sr-only">
          {t("caption", { colour, symbol })}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={CELL_CLASS}>
              {t("manaValue")}
            </th>
            <th scope="col" className={CELL_CLASS}>
              {t("pips")}
            </th>
            <th scope="col" className={CELL_CLASS}>
              {t("sources")}
            </th>
            <th scope="col" className={CELL_CLASS}>
              {t("cards")}
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map(({ manaValue, pips, entry, cards }) => (
            <tr key={entry.kind === "exact" ? entry.entry : entry.asked}>
              <td className={CELL_CLASS}>{manaValue}</td>
              <td className={CELL_CLASS}>{pips}</td>
              <td className={CELL_CLASS}>
                {entry.kind === "exact"
                  ? entry.sources
                  : t("nearestLower", {
                      sources: entry.sources,
                      entry: entry.entry,
                    })}
              </td>
              <td className={CELL_CLASS}>
                <ul>
                  {cards.map((card) => (
                    <li key={card.name + card.cost}>
                      {t("card", {
                        name: card.name,
                        copies: card.copies,
                        role: card.commander ? "commander" : "spell",
                        gold: card.gold ? "yes" : "no",
                        skipped: skipped.has(card.name) ? "yes" : "no",
                      })}
                    </li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
