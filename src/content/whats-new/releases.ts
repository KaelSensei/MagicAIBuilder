/**
 * The release notes players read at `/whats-new` and in its Atom feed.
 *
 * One file per released version, written by hand, in English and in French
 * (I-52 requirements 1.1 to 1.6). The developer changelog stays in
 * `docs/project/changelog.md`; nothing is copied from it.
 *
 * To add a note when a version is released, in the `chore/docs` pull request
 * that names the version in `package.json`, never in a feature branch:
 *
 * 1. Copy the newest file to `v<major>-<minor>-<patch>.ts` and write its
 *    `version` and its `releasedOn`, the day the version reaches production.
 *    If the release slips, correct the date before it goes out.
 * 2. Write a few notes, `new` first, then `improved`, then `fixed`: only what
 *    a player would notice, and only what that version really puts in
 *    production. No internal work, no pull request number, nobody's name. Tell a
 *    security fix by its effect, without the detail of the flaw.
 * 3. Write each sentence in English and in French, 200 characters at most.
 *    A French speaker reads the French; no machine translation goes out unread.
 * 4. Give a `link` when one page is concerned: a locale-free path of this site.
 * 5. Put the release first in the list below, and run
 *    `npx vitest run src/content/whats-new`.
 *
 * Do not rename a released version: feed readers know it by that name and
 * would announce it again. A version with nothing for players has no file.
 *
 * @module content/whats-new/releases
 */
import type { Release } from "@/lib/whats-new/release-note";
import { RELEASE_0_1_0 } from "./v0-1-0";
import { RELEASE_0_2_0 } from "./v0-2-0";
import { RELEASE_0_3_0 } from "./v0-3-0";

/** Every release that brought something to players, newest first. */
export const RELEASES: readonly Release[] = [
  RELEASE_0_3_0,
  RELEASE_0_2_0,
  RELEASE_0_1_0,
];
