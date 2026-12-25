"use client";
/**
 * The tags and labels a decklist carries from its site, which the deck does not keep (I-62
 * slice 1, I-37 requirement 7.6). The import's preview shows it, before anything is written.
 *
 * @module components/deck/ImportLeftOutTags
 */
import { useTranslations } from "next-intl";
import { ImportNote } from "@/components/deck/ImportNote";
import type { TaggedLine } from "@/lib/deck/line-marks";

/**
 * Says how many cards lose their tags and names each tag once, or renders nothing when no line
 * has one.
 *
 * @param lines - the lines that carry tags, from the parsed decklist
 */
export function ImportLeftOutTags({
  lines,
}: {
  readonly lines: readonly TaggedLine[];
}) {
  const t = useTranslations("deck.import");
  if (lines.length === 0) return null;
  const tags = [...new Set(lines.flatMap((line) => line.tags))];
  return (
    <ImportNote>
      <p className="max-h-24 overflow-y-auto break-words">
        {t("leftOutTags", { count: lines.length, tags: tags.join(", ") })}
      </p>
    </ImportNote>
  );
}
