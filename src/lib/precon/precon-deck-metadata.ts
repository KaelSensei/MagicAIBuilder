/**
 * The title, description, addresses and link preview of one precon's page
 * (I-17 slice 2).
 *
 * @module precon/precon-deck-metadata
 */
import type { Metadata } from "next";
import { getFormatter } from "next-intl/server";
import {
  alternatesFor,
  localePath,
  servedLocaleFor,
} from "@/lib/seo/alternates";
import { DECK_IMAGE_SIZE } from "@/lib/seo/deck-image";
import { metadataTranslations } from "@/lib/seo/page-metadata";
import { socialPreview } from "@/lib/seo/social-preview";
import type { PreconDeck } from "./precon-deck";
import { preconImagePath, preconPath } from "./precon-path";

/**
 * @param locale - the `[locale]` segment as the route supplies it
 * @param deck - the precon; its commander is left out when the card was not read
 * @returns the page's metadata in the page's language
 */
export async function preconDeckMetadata(
  locale: string,
  { summary, commander }: Pick<PreconDeck, "summary" | "commander">
): Promise<Metadata> {
  const served = servedLocaleFor(locale);
  const [t, format] = await Promise.all([
    metadataTranslations(locale, "preconDeck"),
    getFormatter({ locale: served }),
  ]);
  const facts = {
    name: summary.name,
    count: summary.cardCount,
    released: format.dateTime(new Date(summary.releaseDate), {
      dateStyle: "long",
      timeZone: "UTC",
    }),
  };
  const description =
    commander.name === null
      ? t("description", facts)
      : t("descriptionLedBy", { ...facts, commander: commander.name });
  const path = preconPath(summary.id);
  return {
    title: t("title", { name: summary.name }),
    description,
    alternates: alternatesFor(locale, path),
    ...socialPreview({
      title: { name: summary.name, phrase: (name) => t("title", { name }) },
      description,
      url: localePath(served, path),
      image: {
        url: preconImagePath(summary),
        ...DECK_IMAGE_SIZE,
        alt: t("imageAlt", { name: summary.name }),
      },
    }),
  };
}
