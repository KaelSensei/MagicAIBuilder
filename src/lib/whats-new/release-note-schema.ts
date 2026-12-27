/**
 * What a release note must hold before players see it (I-52 requirement 1.2).
 *
 * Site context, pure. Read by the test of `src/content/whats-new/`, not by the
 * page: the notes ship with the code, so they are checked once, before the
 * merge. The types of `release-note.ts` refuse a missing language when the
 * code compiles; this schema also refuses what a type cannot see, such as a
 * blank sentence, a link to another site or a list out of order.
 *
 * @module whats-new/release-note-schema
 */
import { z } from "zod";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { compareVersions } from "./new-releases";
import { RELEASE_NOTE_KINDS } from "./release-note";

/** Longer than this, a note is no longer read at a glance. */
const MAX_SENTENCE_LENGTH = 200;

/** A link is a few words. */
const MAX_LABEL_LENGTH = 40;

/** Path segments of letters, digits and hyphens: no other origin can be written so. */
const SITE_PATH = /^(?:\/[a-z0-9-]+)+$/;

/** One text in every served language; one that is missing or blank is refused. */
function localizedText(maxLength: number) {
  return z.record(
    z.enum(SUPPORTED_LOCALES),
    z.string().trim().min(1).max(maxLength)
  );
}

const releaseSchema = z.strictObject({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  releasedOn: z.iso.date(),
  notes: z
    .array(
      z.strictObject({
        kind: z.enum(RELEASE_NOTE_KINDS),
        text: localizedText(MAX_SENTENCE_LENGTH),
        link: z
          .strictObject({
            href: z.string().regex(SITE_PATH),
            label: localizedText(MAX_LABEL_LENGTH),
          })
          .optional(),
      })
    )
    .min(1),
});

/**
 * Every release, newest first and each version once: the order the page and
 * the feed show them in.
 */
export const releaseListSchema = z
  .array(releaseSchema)
  .superRefine((releases, context) => {
    const versions = new Set<string>();
    let previous: { version: string; releasedOn: string } | undefined;

    for (const [index, { version, releasedOn }] of releases.entries()) {
      if (versions.has(version)) {
        context.addIssue({
          code: "custom",
          path: [index, "version"],
          message: `Version ${version} is listed twice.`,
        });
      }
      // ISO days compare as text.
      if (previous !== undefined && releasedOn > previous.releasedOn) {
        context.addIssue({
          code: "custom",
          path: [index, "releasedOn"],
          message: "The newest release comes first.",
        });
      } else if (
        previous !== undefined &&
        compareVersions(version, previous.version) > 0
      ) {
        context.addIssue({
          code: "custom",
          path: [index, "version"],
          message: `Version ${version} is higher than a later one: players would never be told that the later one is new.`,
        });
      }
      versions.add(version);
      previous = { version, releasedOn };
    }
  });
