import type { Metadata, Viewport } from "next";
import { manifestPathFor } from "@/lib/pwa/web-app-manifest";
import { servedLocaleFor, siteUrl } from "@/lib/seo/alternates";
import {
  metadataTranslations,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import localFont from "next/font/local";
import { ScrubbedSpeedInsights } from "@/components/layout/ScrubbedSpeedInsights";
import "@/styles/globals.css";
import { routing } from "@/i18n/routing";
import { themeBootScript } from "@/lib/theme/preference";
import { Providers } from "./providers";

// The fonts are committed files, so `next build` reads them from disk instead
// of downloading them from Google Fonts, whose malformed answers failed
// builds (backlog row 54). Sources, licences, and how the files were cut to
// match what Google served: `src/styles/fonts/README.md`.

/** Geist, second in the body font stack (`globals.css`): Latin. */
const geistSans = localFont({
  src: "../../styles/fonts/geist/geist-variable-latin.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
});

/**
 * Inter, the body font: Latin, and Cyrillic for the `ru` locale. The weight
 * range is the 300–600 the app has always loaded; bolder text renders at
 * 600, as it did.
 */
const inter = localFont({
  src: "../../styles/fonts/inter/inter-variable-latin-cyrillic.woff2",
  weight: "300 600",
  variable: "--font-inter",
});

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
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    openGraph: {
      title,
      description,
      type: "website",
      // What a chat app shows for a link to a page with no image of its own.
      // A PNG, rendered from `og-image.svg`: Discord reads no SVG (I-46 2.4).
      images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    },
  };
}

/**
 * Theme colour for light and dark schemes, the Lumen backgrounds, and an
 * edge-to-edge page.
 *
 * `viewportFit: "cover"` lets the page draw under the notch and the home
 * indicator, in an installed window and in a Safari tab on a notched iPhone
 * alike (I-40 requirement 2.1). `globals.css` keeps the content clear: the
 * body pads by the side insets, each bar at the top or bottom edge pads by
 * that edge's inset with a `safe-*` utility, and an element fixed to the
 * viewport adds the side insets itself.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1628" },
  ],
  viewportFit: "cover",
};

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

  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body
        className={`${geistSans.variable} ${inter.variable} antialiased min-h-screen bg-[var(--background)] text-[var(--text-primary)]`}
      >
        {/* `locale` is passed explicitly rather than left to be inferred from
            the request context. next-intl can infer it, but only while that
            context is available — which is not guaranteed during a partial or
            streamed re-render, and the app has an intermittent
            "context from NextIntlClientProvider was not found" on exactly that
            path. This is hardening, not a proven fix: the flake has never been
            reproduced deliberately. */}
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
        <ScrubbedSpeedInsights />
      </body>
    </html>
  );
}
