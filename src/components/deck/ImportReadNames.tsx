"use client";
/**
 * The names of a pasted decklist read in the player's language, each with the card it became, in
 * the import's preview (I-11). The deck stores the card, so the player can check it before
 * anything is written.
 *
 * @module components/deck/ImportReadNames
 */
import { useTranslations } from "next-intl";
import type { ReadName } from "@/lib/deck/import-printed-names";

/**
 * Lists the names read, or renders nothing when the list holds none.
 *
 * @param names - the names, each once, in the list's order
 */
export function ImportReadNames({
  names,
}: {
  readonly names: readonly ReadName[];
}) {
  const t = useTranslations("deck.import");
  if (names.length === 0) return null;
  return (
    <div>
      <p>{t("readNames", { count: names.length })}</p>
      <ul className="max-h-24 overflow-y-auto list-disc list-inside break-words text-[var(--text-secondary)]">
        {names.map(({ typed, card }) => (
          <li key={typed}>{t("readName", { typed, card })}</li>
        ))}
      </ul>
    </div>
  );
}
