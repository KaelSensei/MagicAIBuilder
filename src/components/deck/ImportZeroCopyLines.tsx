"use client";
/**
 * The lines of a decklist that ask for 0 copies, which add nothing: the import's preview and bulk
 * edit name them, so that no line is left out in silence.
 *
 * @module components/deck/ImportZeroCopyLines
 */
import { useTranslations } from "next-intl";
import { ImportNote } from "@/components/deck/ImportNote";

/**
 * Names each card once, or renders nothing when no line asks for 0 copies.
 *
 * @param names - the cards of those lines, from the parsed decklist
 */
export function ImportZeroCopyLines({
  names,
}: {
  readonly names: readonly string[];
}) {
  const t = useTranslations("deck.import");
  if (names.length === 0) return null;
  return (
    <ImportNote>
      <p className="max-h-24 overflow-y-auto break-words">
        {t("zeroCopyLines", { names: [...new Set(names)].join(", ") })}
      </p>
    </ImportNote>
  );
}
