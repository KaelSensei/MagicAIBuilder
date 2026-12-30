import type { Metadata } from "next";
import { JsonLd, softwareApplicationJsonLd } from "@/components/JsonLd";
import { LandingPage } from "@/components/landing/LandingPage";
import {
  alternatesFor,
  isSupportedLocale,
  localePath,
  siteUrl,
} from "@/lib/seo/alternates";
import { metadataTranslations, sitePagePreview } from "@/lib/seo/page-metadata";
import { routing } from "@/i18n/routing";

type Props = Readonly<{
  params: Promise<{ locale: string }>;
}>;

/**
 * The home page's addresses and link preview. Its title and description are the
 * layout's: a `title` set here would get the layout's "| MagicAIBuilder" after
 * a title that already names the site. The preview's address stays out of the
 * layout, which every page without a preview of its own inherits.
 *
 * The `"use client"` this file used to carry was redundant — `LandingPage`
 * declares it already — and it blocked the metadata export, which a client
 * component cannot have.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await metadataTranslations(locale, "site");

  return {
    alternates: alternatesFor(locale, "/"),
    ...(await sitePagePreview(locale, "/", {
      title: t("title"),
      description: t("description"),
    })),
  };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  const servedLocale = isSupportedLocale(locale)
    ? locale
    : routing.defaultLocale;
  const canonicalUrl = `${siteUrl()}${localePath(servedLocale, "/")}`;

  return (
    <>
      <JsonLd data={{ ...softwareApplicationJsonLd, url: canonicalUrl }} />
      <LandingPage />
    </>
  );
}
