"use client";
/**
 * The pasted lines that add nothing, each with its number, its text and why.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/LeftOutLines
 */
import { useTranslations } from "next-intl";
import type { LeftOutLine } from "@/lib/collection/wanted/pasted-list";

/** The lines, or nothing when there is none. */
export function LeftOutLines({
  lines,
}: {
  readonly lines: readonly LeftOutLine[];
}) {
  const t = useTranslations("collection.wanted.paste");
  if (lines.length === 0) return null;
  return (
    <section className="space-y-2">
      <h4 className="font-medium text-[var(--text-primary)]">
        {t("leftOut", { count: lines.length })}
      </h4>
      <ul className="space-y-2">
        {lines.map(({ line, text, why }) => (
          <li key={line} className="min-w-0 [overflow-wrap:anywhere]">
            <span className="text-[var(--text-primary)]">
              {t("line", { line, text })}
            </span>{" "}
            {t(`why.${why}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
