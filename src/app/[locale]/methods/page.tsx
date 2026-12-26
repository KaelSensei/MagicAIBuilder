/**
 * How the site's figures are computed (`/methods`, I-34 slice 3).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`). It reads
 * no session and no request data, so it renders at build time, once per served
 * language. The view renders on the server and reads the locale from
 * `setRequestLocale`, without which next-intl would read the request's headers
 * and make the page dynamic.
 */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Header } from "@/components/layout/Header";
import { MethodsView } from "@/components/methods/MethodsView";
import { METHODS_CONTENT } from "@/content/methods/methods";
import { localizeMethods, METHODS_PATH } from "@/lib/methods/method";
import { methodFacts } from "@/lib/methods/method-facts";
import { localePath, servedLocaleFor, siteUrl } from "@/lib/seo/alternates";
import {
  indexedPageMetadata,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";

export const generateMetadata = indexedPageMetadata("methods", METHODS_PATH);

/** The methods, in the language of the address. */
export default async function MethodsPage({ params }: LocaleMetadataProps) {
  const locale = servedLocaleFor((await params).locale);
  setRequestLocale(locale);
  const [deck, playtest] = await Promise.all([
    getTranslations({ locale, namespace: "deck" }),
    getTranslations({ locale, namespace: "playtest" }),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <MethodsView
        content={localizeMethods(
          METHODS_CONTENT,
          locale,
          methodFacts(locale, { deck, playtest })
        )}
        url={`${siteUrl()}${localePath(locale, METHODS_PATH)}`}
      />
    </div>
  );
}
