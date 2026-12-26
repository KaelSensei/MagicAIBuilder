/**
 * What a released version brought to players, as `/whats-new` and its Atom
 * feed tell it (I-52 slice 6).
 *
 * Site context, pure. The notes themselves are written by hand in
 * `src/content/whats-new/`; `release-note-schema.ts` checks them in a test.
 * Not responsible for: the developer changelog, `docs/project/changelog.md`,
 * from which nothing here is generated.
 *
 * @module whats-new/release-note
 */
import type { SupportedLocale } from "@/i18n/routing";

/** The kinds of change players are told about, in the order the page offers them. */
export const RELEASE_NOTE_KINDS = ["new", "improved", "fixed"] as const;

/**
 * - `new`: something players could not do before.
 * - `improved`: something they could do, done better.
 * - `fixed`: a problem they could hit, gone.
 */
export type ReleaseNoteKind = (typeof RELEASE_NOTE_KINDS)[number];

/** One text in every served language: a missing one does not compile. */
export type LocalizedText = Readonly<Record<SupportedLocale, string>>;

/** The page a note is about. */
interface ReleaseNoteLink<Text> {
  /** Locale-free path of a page of this site, such as `/collection`. */
  readonly href: string;
  /** Says where it leads, since a screen reader may read it out of its sentence. */
  readonly label: Text;
}

interface NoteWith<Text> {
  readonly kind: ReleaseNoteKind;
  /** One short sentence for players, plain text. */
  readonly text: Text;
  readonly link?: ReleaseNoteLink<Text>;
}

interface ReleaseWith<Note> {
  /** `package.json`'s version when the release reached production, such as `0.2.0`. */
  readonly version: string;
  /** The day production received it, `YYYY-MM-DD`. */
  readonly releasedOn: string;
  readonly notes: readonly Note[];
}

/** A release as it is written, in every served language. */
export type Release = ReleaseWith<NoteWith<LocalizedText>>;

/** One note in the reader's language. */
export type LocalizedReleaseNote = NoteWith<string>;

/** A release in the reader's language. */
export type LocalizedRelease = ReleaseWith<LocalizedReleaseNote>;

/**
 * The releases in one language, in the same order, so that a page sends its
 * reader no other language.
 */
export function localizeReleases(
  releases: readonly Release[],
  locale: SupportedLocale
): readonly LocalizedRelease[] {
  return releases.map(({ version, releasedOn, notes }) => ({
    version,
    releasedOn,
    notes: notes.map(({ kind, text, link }) => ({
      kind,
      text: text[locale],
      ...(link === undefined
        ? {}
        : { link: { href: link.href, label: link.label[locale] } }),
    })),
  }));
}

/**
 * The `id` of a release's section on the page, and the fragment that leads to
 * it. Feed readers know a release by this address, so its form must not change.
 */
export function releaseAnchor(version: string): string {
  return `v${version}`;
}
