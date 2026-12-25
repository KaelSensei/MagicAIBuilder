/**
 * The title and description of one precon line's page (I-106 slice 2).
 *
 * @module precon/line-metadata
 */
import type { Metadata } from "next";
import { metadataTranslations } from "@/lib/seo/page-metadata";
import type { LineComparison } from "./line-comparison";

/**
 * @param locale - the `[locale]` segment as the route supplies it
 * @param line - the line, named by its set code when the set's name was not read
 * @returns the page's title and description in the page's language
 */
export async function preconLineMetadata(
  locale: string,
  { setName, comparison }: Pick<LineComparison, "setName" | "comparison">
): Promise<Metadata> {
  const t = await metadataTranslations(locale, "preconLine");
  const line = setName ?? comparison.line.toUpperCase();
  return {
    title: t("title", { line }),
    description: t("description", { line }),
  };
}
