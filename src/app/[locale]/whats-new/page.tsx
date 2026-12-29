/**
 * What each released version brought to players (`/whats-new`, I-52 slice 6).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`), and it is
 * offered to search engines. It reads no session and no request data, so it
 * renders at build time, once per served language, with that language's notes
 * alone. Its metadata announces the Atom feed of the same language.
 */
import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { ReleaseNotesView } from "@/components/whats-new/ReleaseNotesView";
import { RELEASES } from "@/content/whats-new/releases";
import { servedLocaleFor } from "@/lib/seo/alternates";
import {
  indexedPageMetadata,
  metadataTranslations,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";
import {
  ATOM_MEDIA_TYPE,
  releaseFeedPath,
  WHATS_NEW_PATH,
} from "@/lib/whats-new/release-feed";
import { localizeReleases } from "@/lib/whats-new/release-note";

const pageMetadata = indexedPageMetadata("whatsNew", WHATS_NEW_PATH);

/** The page's own metadata, and a link to its feed for browsers and readers to find. */
export async function generateMetadata(
  props: LocaleMetadataProps
): Promise<Metadata> {
  const { locale } = await props.params;
  const [t, metadata] = await Promise.all([
    metadataTranslations(locale, "whatsNew"),
    pageMetadata(props),
  ]);
  const feed = {
    url: releaseFeedPath(servedLocaleFor(locale)),
    title: t("title"),
  };

  return {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      types: { [ATOM_MEDIA_TYPE]: [feed] },
    },
  };
}

/** The release notes, in the language of the address. */
export default async function WhatsNewPage({ params }: LocaleMetadataProps) {
  const { locale } = await params;
  const servedLocale = servedLocaleFor(locale);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <ReleaseNotesView
        releases={localizeReleases(RELEASES, servedLocale)}
        feedHref={releaseFeedPath(servedLocale)}
      />
    </div>
  );
}
