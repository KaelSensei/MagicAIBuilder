"use client";
/**
 * The cards a decklist import added in fewer copies than the list asks for, each with the copies
 * that fit the format's limit (CR 100.2a, CR 903.5b).
 *
 * It sits under the import's result, before the cards the deck refused, so no copy goes missing
 * without a word.
 *
 * @module components/deck/ImportShortenedCards
 */
import { useTranslations } from "next-intl";
import { ImportNote } from "@/components/deck/ImportNote";
import type { ShortenedCard } from "@/components/deck/deck-import";

/**
 * Lists the shortened cards, or renders nothing when every line the deck took joined in full.
 *
 * @param shortened - The shortened cards, each name once, from the import's outcome
 */
export function ImportShortenedCards({
  shortened,
}: {
  readonly shortened: readonly ShortenedCard[];
}) {
  const t = useTranslations("deck.import.shortened");
  const formatName = useTranslations("deck.format.name");
  if (shortened.length === 0) return null;

  return (
    <ImportNote role="alert" className="text-sm">
      <p>{t("title", { count: shortened.length })}</p>
      <ul className="max-h-24 overflow-y-auto list-disc list-inside break-words">
        {shortened.map(({ name, copies, requested, format }) => (
          <li key={name}>
            {t("line", { name, copies, requested, format: formatName(format) })}
          </li>
        ))}
      </ul>
    </ImportNote>
  );
}
