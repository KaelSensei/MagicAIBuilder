/**
 * The release notes players read at `/whats-new`, checked whole: a note
 * without its French or its English, out of order or leading nowhere fails
 * here, before it can reach a player.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { releaseListSchema } from "@/lib/whats-new/release-note-schema";
import { RELEASES } from "./releases";

const LINKED_PAGES = RELEASES.flatMap((release) =>
  release.notes.flatMap((note) =>
    note.link === undefined ? [] : [note.link.href]
  )
);

describe("the release notes", () => {
  it("are complete, in English and in French, newest release first", () => {
    const result = releaseListSchema.safeParse(RELEASES);

    expect(result.error?.issues ?? []).toEqual([]);
  });

  it.each(LINKED_PAGES)("lead to a page that exists: %s", (href) => {
    const page = join(process.cwd(), "src/app/[locale]", href, "page.tsx");

    expect(existsSync(page)).toBe(true);
  });

  it("speak to players: no pull request number and no initiative id", () => {
    const sentences = RELEASES.flatMap((release) =>
      release.notes.flatMap((note) => [note.text.en, note.text.fr])
    );

    expect(sentences.filter((text) => /#\d|\bI-\d/.test(text))).toEqual([]);
  });
});
