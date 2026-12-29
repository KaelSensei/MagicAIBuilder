import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { alternatesFor, servedLocaleFor } from "./alternates";
import { isOfferedIn, type IndexedFixedPagePath } from "./index-policy";
import { SITE_PREVIEW_IMAGE, type PreviewImage } from "./social-preview";

/**
 * Page titles and descriptions in the language the page is served in.
 *
 * A page's title leaves the site's name out: the template of the root layout
 * adds it, and a title that held it too showed it twice in the browser's tab.
 *
 * Every `generateMetadata` under `[locale]` used to write English, so a
 * crawler reading `/fr/...` found a French page with an English title and
 * description. The text now lives in the `metadata` message namespace, one
 * entry per page.
 */

/** Props Next.js passes to `generateMetadata` under the `[locale]` segment. */
export interface LocaleMetadataProps {
  readonly params: Promise<{ readonly locale: string }>;
}

/** Pages whose title and description are fixed text, keyed by namespace. */
export const FIXED_PAGE_NAMESPACES = [
  "collection",
  "collection.wanted",
  "giftPage",
  "giftReservations",
  "glossary",
  "help",
  "rules.changes",
  "rules.comprehensive",
  "rules.gameChangers",
  "settings.account",
  "settings.accountDeleted",
  "settings.apiKeys",
  "settings.myReports",
  "settings.notifications",
  "settings.printings",
  "settings.security",
  "apiChangelog",
  "precons",
  "projects.list",
  "projects.project",
  "installHelp",
  "methods",
  "reportProblem",
  "whatsNew",
] as const;

/** A page whose title and description do not depend on what it shows. */
export type FixedPageNamespace = (typeof FIXED_PAGE_NAMESPACES)[number];

/** A page's entry in the `metadata` message namespace. */
export type MetadataNamespace =
  | FixedPageNamespace
  | "commanderDecks"
  | "deck"
  | "manifest"
  | "preconDeck"
  | "preconLine"
  | "profile"
  | "rules.announcement"
  | "share"
  | "site";

/**
 * Translator for one page's metadata messages.
 *
 * @param localeParam The `[locale]` segment as the route supplies it; one that
 *   is not served reads the default locale (see `servedLocaleFor`).
 * @param namespace The page's entry under `metadata`.
 * @returns A translator scoped to `metadata.<namespace>`.
 */
export function metadataTranslations(
  localeParam: string,
  namespace: MetadataNamespace
) {
  return getTranslations({
    locale: servedLocaleFor(localeParam),
    namespace: `metadata.${namespace}`,
  });
}

/**
 * The site's image, for the link preview of a page with no image of its own.
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @returns The image, described by the site's title in the page's language.
 */
export async function sitePreviewImage(
  localeParam: string
): Promise<PreviewImage> {
  const t = await metadataTranslations(localeParam, "site");
  return { ...SITE_PREVIEW_IMAGE, alt: t("title") };
}

/**
 * `generateMetadata` for a page whose title and description are fixed text.
 *
 * @param namespace The page's entry under `metadata`, holding `title` and
 *   `description`.
 * @param rest Anything else the page declares, such as a robots directive.
 * @returns A `generateMetadata` for the page to export.
 */
export function fixedPageMetadata(
  namespace: FixedPageNamespace,
  rest: Omit<Metadata, "title" | "description"> = {}
): (props: LocaleMetadataProps) => Promise<Metadata> {
  return async ({ params }) => {
    const { locale } = await params;
    const t = await metadataTranslations(locale, namespace);

    return { ...rest, title: t("title"), description: t("description") };
  };
}

/**
 * `generateMetadata` for a fixed-text page offered to search engines: its
 * title and description, its canonical address and its version in each
 * served locale plus `x-default` (I-34 5.2), the set the sitemap also uses.
 * In a language it is not offered in yet (`isOfferedIn`), `noindex` instead.
 *
 * @param namespace The page's entry under `metadata`, holding `title` and
 *   `description`.
 * @param path The page's locale-free path, one the sitemap lists
 *   (`INDEXED_FIXED_PAGE_PATHS`), so a page cannot offer itself to search
 *   engines while the sitemap leaves it out (I-34 4.1).
 * @returns A `generateMetadata` for the page to export.
 */
export function indexedPageMetadata(
  namespace: FixedPageNamespace,
  path: IndexedFixedPagePath
): (props: LocaleMetadataProps) => Promise<Metadata> {
  const fixedText = fixedPageMetadata(namespace);

  return async (props) => {
    const { locale } = await props.params;
    return indexedMetadata(locale, path, await fixedText(props));
  };
}

/**
 * The metadata of a page offered to search engines whose title and description
 * the caller already has, such as a help article's: `indexedPageMetadata`'s
 * rule for the addresses and `noindex`.
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @param path The page's locale-free path, one the sitemap lists.
 * @param text The page's title and description, in the page's language.
 */
export function indexedMetadata(
  localeParam: string,
  path: IndexedFixedPagePath,
  text: Pick<Metadata, "title" | "description">
): Metadata {
  return isOfferedIn(servedLocaleFor(localeParam), path)
    ? { ...text, alternates: alternatesFor(localeParam, path) }
    : { ...text, robots: { index: false } };
}
