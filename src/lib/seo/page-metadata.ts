import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { alternatesFor, localePath, servedLocaleFor } from "./alternates";
import { isOfferedIn, type IndexedFixedPagePath } from "./index-policy";
import {
  SITE_PREVIEW_IMAGE,
  socialPreview,
  type PreviewImage,
} from "./social-preview";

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

/** A page's title and description, in the page's language. */
export interface PageText {
  readonly title: string;
  readonly description: string;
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
 * The link preview of a page with no image of its own: its title, description
 * and address, and the site's image (I-46 requirement 2.1). A page without a
 * preview inherits the layout's, so a link to it reads as one to the home page.
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @param path The page's locale-free path, starting with a slash.
 * @param text What the preview says about the page.
 * @returns `openGraph` and `twitter`, to spread into the page's metadata.
 */
export async function sitePagePreview(
  localeParam: string,
  path: string,
  { title, description }: PageText
): Promise<Pick<Metadata, "openGraph" | "twitter">> {
  return socialPreview({
    title: { name: title, phrase: (name) => name },
    description,
    url: localePath(servedLocaleFor(localeParam), path),
    image: await sitePreviewImage(localeParam),
  });
}

/** A fixed-text page's title and description, in the language it is served in. */
async function fixedPageText(
  localeParam: string,
  namespace: FixedPageNamespace
): Promise<PageText> {
  const t = await metadataTranslations(localeParam, namespace);
  return { title: t("title"), description: t("description") };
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
    return { ...rest, ...(await fixedPageText(locale, namespace)) };
  };
}

/**
 * `generateMetadata` for a fixed-text page anyone can open that the sitemap
 * does not list: its title and description, and the link preview made of them,
 * since a player can paste any address in a chat (I-46 requirement 2.1). It
 * names no canonical address; a page the sitemap lists names its own through
 * `indexedPageMetadata`.
 *
 * @param namespace The page's entry under `metadata`, holding `title` and
 *   `description`.
 * @param path The page's locale-free path, starting with a slash.
 * @param directives The page's robots directive, when it has one.
 * @returns A `generateMetadata` for the page to export.
 */
export function publicPageMetadata(
  namespace: FixedPageNamespace,
  path: string,
  directives: Pick<Metadata, "robots"> = {}
): (props: LocaleMetadataProps) => Promise<Metadata> {
  return async ({ params }) => {
    const { locale } = await params;
    const text = await fixedPageText(locale, namespace);
    return {
      ...directives,
      ...text,
      ...(await sitePagePreview(locale, path, text)),
    };
  };
}

/**
 * `generateMetadata` for a fixed-text page offered to search engines: its
 * title and description, the link preview made of them, its canonical address
 * and its version in each served locale plus `x-default` (I-34 5.2), the set
 * the sitemap also uses. In a language it is not offered in yet
 * (`isOfferedIn`), `noindex` instead of the addresses.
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
  return async ({ params }) => {
    const { locale } = await params;
    return indexedMetadata(
      locale,
      path,
      await fixedPageText(locale, namespace)
    );
  };
}

/**
 * The metadata of a page offered to search engines whose title and description
 * the caller already has, such as a help article's: `indexedPageMetadata`'s
 * rule for the addresses and `noindex`.
 *
 * The page keeps its link preview where it asks for `noindex`: a player can
 * paste any address in a chat.
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @param path The page's locale-free path, one the sitemap lists.
 * @param text The page's title and description, in the page's language.
 */
export async function indexedMetadata(
  localeParam: string,
  path: IndexedFixedPagePath,
  text: PageText
): Promise<Metadata> {
  const page = {
    ...text,
    ...(await sitePagePreview(localeParam, path, text)),
  };

  return isOfferedIn(servedLocaleFor(localeParam), path)
    ? { ...page, alternates: alternatesFor(localeParam, path) }
    : { ...page, robots: { index: false } };
}
