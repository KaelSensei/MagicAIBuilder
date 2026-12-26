/**
 * The Atom feed of the release notes, one per served language (I-52
 * requirement 1.7): RFC 4287, https://www.rfc-editor.org/rfc/rfc4287.
 *
 * Site context, pure. One entry per release, its notes as an HTML list. Every
 * text is escaped twice where Atom asks for it: once for the HTML of the
 * content, once for the XML around it (RFC 4287, section 3.1.1.2).
 * Not responsible for: the HTTP answer, `src/app/whats-new/feed.xml/route.ts`.
 *
 * @module whats-new/release-feed
 */
import type { SupportedLocale } from "@/i18n/routing";
import { escapeXmlAttribute } from "@/lib/deck/exports/xml";
import { localePath, siteUrl } from "@/lib/seo/alternates";
import type { IndexedFixedPagePath } from "@/lib/seo/index-policy";
import { escapeHtml } from "@/lib/text/escape-html";
import {
  releaseAnchor,
  type LocalizedRelease,
  type LocalizedReleaseNote,
  type ReleaseNoteKind,
} from "./release-note";

/** The locale-free path of the page the feed follows. */
export const WHATS_NEW_PATH = "/whats-new" satisfies IndexedFixedPagePath;

/** The media type of an Atom document (RFC 4287, section 7). */
export const ATOM_MEDIA_TYPE = "application/atom+xml";

/** Atom requires a date (RFC 4287, section 4.1.1), even of a feed with no release. */
const DAY_WITHOUT_RELEASE = "1970-01-01";

/** The words of the feed, in its language. */
export interface ReleaseFeedWords {
  readonly title: string;
  readonly subtitle: string;
  /** An entry's title, such as « Version 0.2.0 ». */
  readonly version: (version: string) => string;
  readonly kind: Readonly<Record<ReleaseNoteKind, string>>;
}

/** The address of a language's feed, outside the locale prefixes, from the site's root. */
export function releaseFeedPath(locale: SupportedLocale): string {
  return `${WHATS_NEW_PATH}/feed.xml?locale=${locale}`;
}

/** The page's address in one language, which also names the feed and its entries. */
function pageUrl(locale: SupportedLocale): string {
  return `${siteUrl()}${localePath(locale, WHATS_NEW_PATH)}`;
}

/** A calendar day as the instant Atom wants (RFC 3339), read in UTC. */
function atomDate(day: string): string {
  return `${day}T00:00:00Z`;
}

/** One note as an HTML list item, its link absolute: a feed reader has no base address. */
function noteHtml(
  { kind, text, link }: LocalizedReleaseNote,
  locale: SupportedLocale,
  words: ReleaseFeedWords
): string {
  const sentence = `<strong>${escapeHtml(words.kind[kind])}</strong> ${escapeHtml(text)}`;
  if (link === undefined) return `<li>${sentence}</li>`;

  const href = escapeHtml(`${siteUrl()}${localePath(locale, link.href)}`);
  return `<li>${sentence} <a href="${href}">${escapeHtml(link.label)}</a></li>`;
}

function entryXml(
  { version, releasedOn, notes }: LocalizedRelease,
  locale: SupportedLocale,
  words: ReleaseFeedWords
): string {
  const url = escapeXmlAttribute(
    `${pageUrl(locale)}#${releaseAnchor(version)}`
  );
  const html = `<ul>${notes.map((note) => noteHtml(note, locale, words)).join("")}</ul>`;

  return `  <entry>
    <id>${url}</id>
    <title>${escapeXmlAttribute(words.version(version))}</title>
    <link rel="alternate" type="text/html" href="${url}"/>
    <published>${atomDate(releasedOn)}</published>
    <updated>${atomDate(releasedOn)}</updated>
    <content type="html">${escapeXmlAttribute(html)}</content>
  </entry>`;
}

/**
 * The feed as an XML document.
 *
 * The page's address identifies the feed, and its fragment identifies a
 * release: a reader that has seen them does not announce them again, so
 * neither may change.
 *
 * @param releases - in the feed's language, newest first
 * @param locale - the feed's language, and the one its links lead to
 * @param words - the feed's own words, in that language
 */
export function releaseFeed(
  releases: readonly LocalizedRelease[],
  locale: SupportedLocale,
  words: ReleaseFeedWords
): string {
  const page = escapeXmlAttribute(pageUrl(locale));
  const self = escapeXmlAttribute(`${siteUrl()}${releaseFeedPath(locale)}`);
  const updated = atomDate(releases[0]?.releasedOn ?? DAY_WITHOUT_RELEASE);
  const entries = releases.map((release) => entryXml(release, locale, words));

  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${locale}">
  <id>${page}</id>
  <title>${escapeXmlAttribute(words.title)}</title>
  <subtitle>${escapeXmlAttribute(words.subtitle)}</subtitle>
  <link rel="self" type="${ATOM_MEDIA_TYPE}" href="${self}"/>
  <link rel="alternate" type="text/html" href="${page}"/>
  <updated>${updated}</updated>
  <author><name>MagicAIBuilder</name></author>
${entries.join("\n")}
</feed>
`;
}
