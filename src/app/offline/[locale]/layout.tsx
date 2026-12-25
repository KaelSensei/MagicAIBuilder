/**
 * The root layout of the offline page (I-19 slice 3), apart from the localized
 * pages (`src/app/[locale]/layout.tsx`).
 *
 * The page is saved whole on the player's device and opens with no
 * connection, so it carries none of what needs one: no session, no queries, no
 * collection, no measurements, and only the texts it shows. It holds nothing
 * about any player: it is built once per language, and the deck comes from the
 * device. The middleware leaves it alone, so it needs no sign-in to download.
 *
 * @module app/offline/[locale]/layout
 */
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { SITE_FONT_CLASS } from "@/app/fonts";
import { SITE_VIEWPORT } from "@/app/site-viewport";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { offlineMessagesOf } from "@/lib/offline/offline-messages";
import { SITE_ICONS } from "@/lib/seo/social-preview";
import { themeBootScript } from "@/lib/theme/preference";
import "@/styles/globals.css";

interface OfflineLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly locale: string }>;
}

/** The page is a file, built with the site: the same for every device. */
export const dynamic = "force-static";

/** Any other language is not found. */
export const dynamicParams = false;

/** One page per served language. */
export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = SITE_VIEWPORT;

/** Its title, and no search engine: it is empty without a saved deck. */
export async function generateMetadata({
  params,
}: OfflineLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "offline.page" });
  return {
    title: `${t("metaTitle")} | MagicAIBuilder`,
    icons: SITE_ICONS,
    robots: { index: false, follow: false },
  };
}

/** The document, with the site's theme and fonts. */
export default async function OfflineLayout({
  children,
  params,
}: OfflineLayoutProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = offlineMessagesOf(await getMessages({ locale }));

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
      </head>
      <body
        className={`${SITE_FONT_CLASS} min-h-screen bg-[var(--background)] text-[var(--text-primary)] antialiased`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
