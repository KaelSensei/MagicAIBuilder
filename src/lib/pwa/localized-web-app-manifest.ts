/**
 * The install manifest of a served locale, with its text read from that
 * locale's catalogue (I-40 slice 1, ADR 0008).
 *
 * Both manifest routes call this: `src/app/manifest.ts` for English at
 * `/manifest.webmanifest`, and `src/app/[locale]/manifest.webmanifest` for
 * the other served locales.
 *
 * @module pwa/localized-web-app-manifest
 */
import type { SupportedLocale } from "@/i18n/routing";
import { metadataTranslations } from "@/lib/seo/page-metadata";
import { buildWebAppManifest, type WebAppManifest } from "./web-app-manifest";

/**
 * The manifest a visitor of `locale` installs.
 *
 * @param locale - a served locale
 * @returns the manifest, in that locale's words
 */
export async function localizedWebAppManifest(
  locale: SupportedLocale
): Promise<WebAppManifest> {
  const t = await metadataTranslations(locale, "manifest");

  return buildWebAppManifest(locale, {
    name: t("name"),
    shortName: t("shortName"),
    description: t("description"),
    shortcuts: {
      library: t("shortcuts.library"),
      newDeck: t("shortcuts.newDeck"),
      collection: t("shortcuts.collection"),
    },
  });
}
