import type { Metadata, Viewport } from "next";
import { manifestPathFor } from "@/lib/pwa/web-app-manifest";
import { servedLocaleFor, siteUrl } from "@/lib/seo/alternates";
import {
  metadataTranslations,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";
import { SITE_ICONS, SITE_PREVIEW_IMAGE } from "@/lib/seo/social-preview";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { ScrubbedSpeedInsights } from "@/components/layout/ScrubbedSpeedInsights";
import { SkipLink } from "@/components/layout/SkipLink";
import "@/styles/globals.css";
import { routing } from "@/i18n/routing";
import { themeBootScript } from "@/lib/theme/preference";
import { SITE_FONT_CLASS } from "@/app/fonts";
import { SITE_VIEWPORT } from "@/app/site-viewport";
import { Providers } from "./providers";

/**
 * Site-wide metadata, in the language of the page. Its title and description
 * are what every page without its own shows, the home page first among them.
 */
export async function generateMetadata({
  params,
}: LocaleMetadataProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await metadataTranslations(locale, "site");
  const title = t("title");
  const description = t("description");

  return {
    // Relative URLs below (the OG image) resolve against this. Without it Next
    // warns and falls back to localhost, so shared links carried a dead preview.
    metadataBase: new URL(siteUrl()),
    title: {
      default: title,
      template: "%s | MagicAIBuilder",
    },
    description,
    keywords: [
      "MTG",
      "Magic the Gathering",
      "Commander",
      "EDH",
      "deck builder",
    ],
    manifest: manifestPathFor(servedLocaleFor(locale)),
    // "default", not "black-translucent": a translucent status bar lets the
    // page draw under it. The header pads by the top inset since I-40 slice 2,
    // so it would stay readable, but the status bar's colour is a design
    // choice that slice left alone.
    appleWebApp: {
      title: "MagicAIBuilder",
      statusBarStyle: "default",
    },
    icons: SITE_ICONS,
    openGraph: {
      title,
      description,
      type: "website",
      images: [SITE_PREVIEW_IMAGE],
    },
  };
}

/** The site's theme colours, and an edge-to-edge page. */
export const viewport: Viewport = SITE_VIEWPORT;

/** Pre-render all supported locales at build time. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  // Before the check, not after it: Next.js renders the page beside this
  // layout, so the page runs even when the locale is refused. Without a locale
  // set, next-intl reads it from the request headers, which a statically
  // generated route may not do, and the 404 became a 500 (`/sw.js`).
  setRequestLocale(servedLocaleFor(locale));

  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body
        className={`${SITE_FONT_CLASS} antialiased min-h-screen bg-[var(--background)] text-[var(--text-primary)]`}
      >
        {/* `locale` is passed explicitly rather than left to be inferred from
            the request context. next-intl can infer it, but only while that
            context is available — which is not guaranteed during a partial or
            streamed re-render, and the app has an intermittent
            "context from NextIntlClientProvider was not found" on exactly that
            path. This is hardening, not a proven fix: the flake has never been
            reproduced deliberately. */}
        <NextIntlClientProvider locale={locale} messages={messages}>
          <SkipLink />
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
        <ScrubbedSpeedInsights />
      </body>
    </html>
  );
}
