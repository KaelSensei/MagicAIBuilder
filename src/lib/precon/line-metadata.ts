/**
 * The title, description and link preview of one precon line's page (I-106
 * slice 2, I-17).
 *
 * @module precon/line-metadata
 */
import type { Metadata } from "next";
import { localePath, servedLocaleFor } from "@/lib/seo/alternates";
import { DECK_IMAGE_SIZE } from "@/lib/seo/deck-image";
import { metadataTranslations } from "@/lib/seo/page-metadata";
import { socialPreview } from "@/lib/seo/social-preview";
import type { LineComparison } from "./line-comparison";
import { preconLineImagePath, preconLinePath } from "./precon-path";

/**
 * @param locale - the `[locale]` segment as the route supplies it
 * @param line - the line, named by its set code when the set's name was not read
 * @returns the page's metadata in the page's language
 */
export async function preconLineMetadata(
  locale: string,
  { setName, comparison }: Pick<LineComparison, "setName" | "comparison">
): Promise<Metadata> {
  const t = await metadataTranslations(locale, "preconLine");
  const name = setName ?? comparison.line.toUpperCase();
  const description = t("description", { line: name });
  return {
    title: t("title", { line: name }),
    description,
    ...socialPreview({
      title: { name, phrase: (line) => t("title", { line }) },
      description,
      url: localePath(servedLocaleFor(locale), preconLinePath(comparison.line)),
      image: {
        url: preconLineImagePath(comparison.line, comparison.decks),
        ...DECK_IMAGE_SIZE,
        alt: t("imageAlt", { line: name }),
      },
    }),
  };
}
