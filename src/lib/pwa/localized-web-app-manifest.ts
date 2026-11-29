/**
 * The install manifest of a served locale, with its text read from that
 * locale's catalogue (I-40 slice 1, ADR 0008).
 *
 * Both manifest routes answer with it: `src/app/manifest.webmanifest` for
 * English at `/manifest.webmanifest`, and `src/app/[locale]/manifest.webmanifest`
 * for every served locale under its prefix.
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

/**
 * The manifest a visitor of `locale` installs, as the answer of a route.
 *
 * The content type is set explicitly: `Response.json` would send
 * `application/json`, and `application/manifest+json` is the type the
 * manifest specification registers
 * (https://www.w3.org/TR/appmanifest/#media-type-registration, read
 * 2026-11-29).
 *
 * @param locale - a served locale
 * @returns a 200 response holding the manifest
 */
export async function webAppManifestResponse(
  locale: SupportedLocale
): Promise<Response> {
  return Response.json(await localizedWebAppManifest(locale), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
