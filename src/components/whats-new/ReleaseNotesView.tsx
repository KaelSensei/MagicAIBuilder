/**
 * The release notes at `/whats-new`: what each version brought, newest first,
 * filtered by kind of change (I-52 requirement 1.7).
 *
 * Site context, ui. The server renders every note, so the page reads without
 * JavaScript; only the filter needs it. A kind is said in words, never by a
 * colour alone (WCAG 2.2 SC 1.4.1).
 * Not responsible for: the notes, in `src/content/whats-new/`, or which release
 * is new for the reader, in `use-release-marks.ts`.
 *
 * @module components/whats-new/ReleaseNotesView
 */
"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Rss } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Link } from "@/i18n/navigation";
import {
  RELEASE_NOTE_KINDS,
  releaseAnchor,
  type LocalizedRelease,
  type LocalizedReleaseNote,
  type ReleaseNoteKind,
} from "@/lib/whats-new/release-note";
import { useReleaseMarks, type ReleaseMark } from "./use-release-marks";

const LINK_CLASS =
  "text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4";

/** What the reader chose to see. */
type KindFilter = "all" | ReleaseNoteKind;

interface ReleaseNotesViewProps {
  /** In the reader's language, newest first. */
  readonly releases: readonly LocalizedRelease[];
  /** The address of the Atom feed in the reader's language. */
  readonly feedHref: string;
}

/** The releases with the notes of one kind only; one left with no note is dropped. */
function releasesOfKind(
  releases: readonly LocalizedRelease[],
  kind: KindFilter
): readonly LocalizedRelease[] {
  if (kind === "all") return releases;
  return releases.flatMap((release) => {
    const notes = release.notes.filter((note) => note.kind === kind);
    return notes.length === 0 ? [] : [{ ...release, notes }];
  });
}

/** One change: its kind, its sentence, and the page it is about. */
function ReleaseNoteItem({ note }: { readonly note: LocalizedReleaseNote }) {
  const t = useTranslations("whatsNew");

  return (
    <li className="grid gap-x-4 gap-y-1 sm:grid-cols-[5rem_minmax(0,1fr)]">
      <span className="text-[0.8125rem] leading-6 font-medium text-[var(--text-secondary)]">
        {t(`kind.${note.kind}`)}
      </span>
      <p className="text-[0.9375rem] leading-6">
        {note.text}
        {note.link === undefined ? null : (
          <>
            {" "}
            <Link href={note.link.href} className={LINK_CLASS}>
              {note.link.label}
            </Link>
          </>
        )}
      </p>
    </li>
  );
}

/** One version, at the address its feed entry leads to. */
function ReleaseSection({
  release,
  mark,
}: {
  readonly release: LocalizedRelease;
  readonly mark: ReleaseMark | null;
}) {
  const t = useTranslations("whatsNew");
  const format = useFormatter();
  const anchor = releaseAnchor(release.version);
  const headingId = `${anchor}-title`;

  return (
    <section
      id={anchor}
      aria-labelledby={headingId}
      className="flex scroll-mt-20 flex-col gap-5 border-t border-[var(--line)] pt-6"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={headingId} className="text-lg font-semibold tabular-nums">
          {t("version", { version: release.version })}
        </h2>
        <time
          dateTime={release.releasedOn}
          className="text-sm text-[var(--text-secondary)]"
        >
          {/* A bare day is midnight UTC; written in UTC, no time zone moves it. */}
          {format.dateTime(new Date(release.releasedOn), {
            dateStyle: "long",
            timeZone: "UTC",
          })}
        </time>
        {mark === null ? null : (
          <span className="rounded border border-[var(--line)] px-2 py-0.5 text-xs text-[var(--text-primary)]">
            {t(`mark.${mark}`)}
          </span>
        )}
      </div>
      <ul className="flex flex-col gap-4">
        {release.notes.map((note) => (
          <ReleaseNoteItem key={note.text} note={note} />
        ))}
      </ul>
    </section>
  );
}

/**
 * Every release, with a filter that offers the kinds they hold and a link to
 * the feed.
 */
export function ReleaseNotesView({
  releases,
  feedHref,
}: ReleaseNotesViewProps) {
  const t = useTranslations("whatsNew");
  const [kind, setKind] = useState<KindFilter>("all");
  const markOf = useReleaseMarks(releases);
  const kindsPresent = RELEASE_NOTE_KINDS.filter((candidate) =>
    releases.some((release) =>
      release.notes.some((note) => note.kind === candidate)
    )
  );

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-10 pb-20 sm:px-8"
    >
      <div className="flex flex-col gap-3">
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight">
          {t("title")}
        </h1>
        <p className="max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("intro")}
        </p>
        {/* A plain anchor: the feed is a document, not a page of the app. */}
        <a
          href={feedHref}
          className={`inline-flex min-h-6 items-center gap-2 self-start text-sm ${LINK_CLASS}`}
        >
          <Rss aria-hidden="true" className="h-4 w-4 shrink-0" />
          {t("feed")}
        </a>
      </div>
      <SegmentedControl<KindFilter>
        aria-label={t("filter.label")}
        options={[
          { value: "all", label: t("filter.all") },
          ...kindsPresent.map((value) => ({
            value,
            label: t(`kind.${value}`),
          })),
        ]}
        value={kind}
        onChange={setKind}
        size="touch"
        className="self-start"
      />
      {releasesOfKind(releases, kind).map((release) => (
        <ReleaseSection
          key={release.version}
          release={release}
          mark={markOf(release)}
        />
      ))}
    </main>
  );
}
