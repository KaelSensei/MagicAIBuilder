"use client";
/**
 * The bracket floor of a sealed list and what raises it, as I-77 states them
 * (I-106 requirement 1.2).
 *
 * A floor is the lowest bracket whose rules admit the list, so it reads "at
 * least": it is no estimate of the deck and no blanket "Bracket 2". Only the
 * restrictions the list trips are named, and one that was not checked says so.
 *
 * @module precon/PreconBracketFloor
 */
import { useTranslations } from "next-intl";
import { comboPairName } from "@/components/deck/combo-pair-name";
import type { BracketFloorRow } from "@/lib/deck/bracket-assessment";
import type { BracketFloorsValue } from "@/lib/deck/precon-comparison";

/** Shows a floor, then the restrictions behind it. */
export function PreconBracketFloor({
  floors: { floor, rows },
}: {
  readonly floors: BracketFloorsValue;
}) {
  const t = useTranslations("precon.comparison");
  const named = rows.filter(
    (row) => row.status === "notChecked" || row.count > 0
  );
  return (
    <>
      <p>{t("floor", { floor })}</p>
      {named.length === 0 ? (
        <p className="mt-1 text-[var(--text-secondary)]">
          {t("nothingRestricted")}
        </p>
      ) : (
        <ul className="mt-1 space-y-1 text-[var(--text-secondary)]">
          {named.map((row) => (
            <li key={row.rule}>
              <Restriction row={row} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** One restriction: its count and the cards or combos behind it, one per line. */
function Restriction({ row }: { readonly row: BracketFloorRow }) {
  const t = useTranslations("precon.comparison");
  const tRule = useTranslations("deck.bracketAudit.floors.rule");
  const rule = tRule(row.rule);
  if (row.status === "notChecked") return t("restrictionNotChecked", { rule });
  const names =
    row.rule === "twoCardCombos" ? row.combos.map(comboPairName) : row.cards;
  return (
    <>
      {t("restriction", { rule, count: row.count })}
      <ul className="pl-3">
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </>
  );
}
